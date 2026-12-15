package com.syncmusic.app.realtime

import android.content.Context
import android.os.Build
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.glance.appwidget.updateAll
import com.syncmusic.app.data.SyncConfigStore
import com.syncmusic.app.widget.SyncMusicGlanceWidget
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

object SupabaseRealtimeBridge {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val client = OkHttpClient.Builder()
        .pingInterval(25, TimeUnit.SECONDS)
        .build()

    private val refCounter = AtomicInteger(1)
    private var webSocket: WebSocket? = null
    private var heartbeatJob: Job? = null
    private var clearSignalJob: Job? = null
    private var lastUploadedCoverUrl: String = ""

    fun ensureConnected(context: Context) {
        if (webSocket != null) return
        val cfg = SyncConfigStore.loadConfig(context)
        if (!cfg.isReady) return

        val wsBase = cfg.supabaseUrl.replaceFirst("https://", "wss://")
        val wsUrl = "$wsBase/realtime/v1/websocket?apikey=${cfg.supabaseAnonKey}&vsn=1.0.0"

        val req = Request.Builder().url(wsUrl).build()
        webSocket = client.newWebSocket(req, object : WebSocketListener() {
            override fun onOpen(ws: WebSocket, response: Response) {
                val joinPayload = JSONObject().apply {
                    put("topic", "realtime:global_friends_music_sync")
                    put("event", "phx_join")
                    put("ref", refCounter.getAndIncrement().toString())
                    put("payload", JSONObject().apply {
                        put("config", JSONObject().apply {
                            put("broadcast", JSONObject().put("ack", false))
                            put("presence", JSONObject().put("key", cfg.userId))
                        })
                    })
                }
                ws.send(joinPayload.toString())
                startHeartbeat(ws)
            }

            override fun onMessage(ws: WebSocket, text: String) {
                handleIncomingMessage(context.applicationContext, text)
            }

            override fun onClosed(ws: WebSocket, code: Int, reason: String) {
                cleanupSocket()
            }

            override fun onFailure(ws: WebSocket, t: Throwable, response: Response?) {
                cleanupSocket()
            }
        })
    }

    private fun startHeartbeat(ws: WebSocket) {
        heartbeatJob?.cancel()
        heartbeatJob = scope.launch {
            while (true) {
                delay(25_000)
                val hb = JSONObject().apply {
                    put("topic", "phoenix")
                    put("event", "heartbeat")
                    put("payload", JSONObject())
                    put("ref", refCounter.getAndIncrement().toString())
                }
                ws.send(hb.toString())
            }
        }
    }

    private fun cleanupSocket() {
        heartbeatJob?.cancel()
        heartbeatJob = null
        webSocket = null
    }

    fun publishHostPresence(
        context: Context,
        title: String,
        artist: String,
        positionMs: Long,
        durationMs: Long,
        isPlaying: Boolean,
        service: String,
        coverWebpBytes: ByteArray?,
    ) {
        scope.launch {
            val appCtx = context.applicationContext
            val cfg = SyncConfigStore.loadConfig(appCtx)
            SyncConfigStore.saveWidgetTrack(appCtx, title, artist, service, coverWebpBytes)
            SyncMusicGlanceWidget().updateAll(appCtx)

            if (!cfg.isReady) return@launch
            ensureConnected(appCtx)

            if (coverWebpBytes != null) {
                uploadCoverWebp(cfg.supabaseUrl, cfg.supabaseAnonKey, cfg.userId, coverWebpBytes)
                    ?.let { lastUploadedCoverUrl = it }
            }

            val trackObj = JSONObject().apply {
                put("title", title)
                put("artist", artist)
                put("coverUrl", lastUploadedCoverUrl)
                put("positionMs", positionMs)
                put("durationMs", durationMs)
                put("isPlaying", isPlaying)
                put("capturedAtMonoMs", SystemClock.elapsedRealtime())
            }

            val presencePayload = JSONObject().apply {
                put("userId", cfg.userId)
                put("username", cfg.username)
                put("nickname", cfg.nickname)
                put("avatarUrl", cfg.avatarUrl)
                put("service", service)
                put("device", "android")
                put("listeningToHostId", JSONObject.NULL)
                put("audioRelayReady", true)
                put("track", trackObj)
            }

            val frame = JSONObject().apply {
                put("topic", "realtime:global_friends_music_sync")
                put("event", "presence")
                put("ref", refCounter.getAndIncrement().toString())
                put("payload", JSONObject().apply {
                    put("type", "presence")
                    put("event", "track")
                    put("payload", presencePayload)
                })
            }

            webSocket?.send(frame.toString())
        }
    }

    private fun uploadCoverWebp(
        baseUrl: String,
        anonKey: String,
        userId: String,
        bytes: ByteArray,
    ): String? {
        return try {
            val path = "$userId/live_cover.webp"
            val req = Request.Builder()
                .url("$baseUrl/storage/v1/object/avatars/$path")
                .addHeader("apikey", anonKey)
                .addHeader("Authorization", "Bearer $anonKey")
                .addHeader("x-upsert", "true")
                .post(bytes.toRequestBody("image/webp".toMediaType()))
                .build()
            client.newCall(req).execute().use { res ->
                if (res.isSuccessful) {
                    "$baseUrl/storage/v1/object/public/avatars/$path?t=${System.currentTimeMillis()}"
                } else null
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun handleIncomingMessage(context: Context, raw: String) {
        try {
            val msg = JSONObject(raw)
            val event = msg.optString("event")
            val cfg = SyncConfigStore.loadConfig(context)
            if (!cfg.isReady) return

            if (event == "broadcast") {
                val outer = msg.optJSONObject("payload") ?: return
                if (outer.optString("event") != "host_control_signal") return
                val payload = outer.optJSONObject("payload") ?: return
                if (payload.optString("targetHostId") != cfg.userId) return

                val senderId = payload.optString("senderId")
                val action = payload.optString("action")
                val avatarUrl = payload.optString("senderAvatarUrl")

                scope.launch {
                    val avatarBytes = downloadBytes(avatarUrl)
                    vibrateShort(context, 12L)
                    SyncConfigStore.saveIncomingSignal(context, senderId, action, avatarBytes)
                    SyncMusicGlanceWidget().updateAll(context)

                    clearSignalJob?.cancel()
                    clearSignalJob = scope.launch {
                        delay(2500)
                        SyncConfigStore.saveIncomingSignal(context, null, null, null)
                        SyncMusicGlanceWidget().updateAll(context)
                    }
                }
            }
        } catch (_: Exception) {
        }
    }

    private fun downloadBytes(url: String): ByteArray? {
        if (!url.startsWith("https://")) return null
        return try {
            client.newCall(Request.Builder().url(url).build()).execute().use { res ->
                if (res.isSuccessful) res.body?.bytes() else null
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun vibrateShort(context: Context, ms: Long) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
                vm.defaultVibrator.vibrate(
                    VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE)
                )
            } else {
                @Suppress("DEPRECATION")
                val v = context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
                v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE))
            }
        } catch (_: Exception) {
        }
    }
}
