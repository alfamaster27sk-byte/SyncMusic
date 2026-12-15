package com.syncmusic.app.service

import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Build
import android.service.notification.NotificationListenerService
import com.syncmusic.app.realtime.SupabaseRealtimeBridge
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.io.ByteArrayOutputStream

class MusicCaptureService : NotificationListenerService() {

    companion object {
        @Volatile
        private var currentActiveController: MediaController? = null

        fun executeHostControl(action: String) {
            val ctrl = currentActiveController ?: return
            when (action) {
                "pause_req" -> ctrl.transportControls.pause()
                "next_req" -> ctrl.transportControls.skipToNext()
            }
        }
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var debounceJob: Job? = null
    private var sessionManager: MediaSessionManager? = null
    private var lastTrackHash: String = ""
    private var lastCoverTrackKey: String = ""

    override fun onListenerConnected() {
        super.onListenerConnected()
        SupabaseRealtimeBridge.ensureConnected(applicationContext)
        sessionManager = getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
        val component = ComponentName(this, MusicCaptureService::class.java)

        sessionManager?.addOnActiveSessionsChangedListener({ controllers ->
            attachToControllers(controllers)
        }, component)

        attachToControllers(sessionManager?.getActiveSessions(component))
    }

    private fun attachToControllers(controllers: List<MediaController>?) {
        val active = controllers?.firstOrNull {
            it.playbackState?.state == PlaybackState.STATE_PLAYING
        } ?: controllers?.firstOrNull() ?: return

        currentActiveController = active

        active.registerCallback(object : MediaController.Callback() {
            override fun onMetadataChanged(metadata: MediaMetadata?) {
                scheduleBroadcast(active)
            }

            override fun onPlaybackStateChanged(state: PlaybackState?) {
                scheduleBroadcast(active)
            }
        })
        scheduleBroadcast(active)
    }

    // Battery Shield: кэш хэша трека + сжатие WebP 512x512 только при смене трека + debounce 800ms
    private fun scheduleBroadcast(controller: MediaController) {
        debounceJob?.cancel()
        debounceJob = scope.launch {
            delay(800)
            val meta = controller.metadata ?: return@launch
            val state = controller.playbackState ?: return@launch

            val title = meta.getString(MediaMetadata.METADATA_KEY_TITLE) ?: return@launch
            val artist = meta.getString(MediaMetadata.METADATA_KEY_ARTIST) ?: "Unknown"
            val durationMs = meta.getLong(MediaMetadata.METADATA_KEY_DURATION).coerceAtLeast(1000L)
            val positionMs = state.position.coerceAtLeast(0L)
            val isPlaying = state.state == PlaybackState.STATE_PLAYING
            val pkg = controller.packageName ?: ""

            val currentHash = "$pkg|$title|$artist|$isPlaying"
            if (currentHash == lastTrackHash) return@launch
            lastTrackHash = currentHash

            val serviceType = when (pkg) {
                "ru.yandex.music" -> "yandex"
                "com.vkontakte.android", "com.uma.musicvk" -> "vk"
                "com.apple.android.music" -> "apple"
                "com.spotify.music" -> "spotify"
                else -> "yandex"
            }

            val trackKey = "$pkg|$title|$artist"
            val coverBytes: ByteArray? = if (trackKey != lastCoverTrackKey) {
                lastCoverTrackKey = trackKey
                val artBitmap: Bitmap? = meta.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART)
                    ?: meta.getBitmap(MediaMetadata.METADATA_KEY_ART)
                artBitmap?.toWebp512Bytes()
            } else {
                null
            }

            SupabaseRealtimeBridge.publishHostPresence(
                context = applicationContext,
                title = title,
                artist = artist,
                positionMs = positionMs,
                durationMs = durationMs,
                isPlaying = isPlaying,
                service = serviceType,
                coverWebpBytes = coverBytes,
            )
        }
    }

    private fun Bitmap.toWebp512Bytes(): ByteArray {
        val scaled = Bitmap.createScaledBitmap(this, 512, 512, true)
        val out = ByteArrayOutputStream()
        val format = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Bitmap.CompressFormat.WEBP_LOSSY
        } else {
            @Suppress("DEPRECATION")
            Bitmap.CompressFormat.WEBP
        }
        scaled.compress(format, 82, out)
        return out.toByteArray()
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }
}
