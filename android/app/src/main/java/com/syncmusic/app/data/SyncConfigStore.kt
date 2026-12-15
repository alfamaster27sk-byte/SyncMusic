package com.syncmusic.app.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import java.io.File
import java.io.FileOutputStream

data class SyncUserConfig(
    val supabaseUrl: String,
    val supabaseAnonKey: String,
    val userId: String,
    val username: String,
    val nickname: String,
    val avatarUrl: String,
) {
    val isReady: Boolean
        get() = supabaseUrl.startsWith("https://") &&
            supabaseAnonKey.length > 20 &&
            userId.isNotBlank()
}

data class IncomingSignalState(
    val senderId: String,
    val action: String,
    val avatarFile: File?,
)

data class WidgetUiState(
    val trackTitle: String,
    val trackArtist: String,
    val service: String,
    val coverBitmap: Bitmap?,
    val listenerAvatars: List<Bitmap>,
    val incomingSignal: IncomingSignalState?,
)

object SyncConfigStore {
    private const val PREFS = "syncmusic_prefs"

    fun saveConfig(context: Context, cfg: SyncUserConfig) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString("supabase_url", cfg.supabaseUrl.trim().trimEnd('/'))
            .putString("supabase_anon", cfg.supabaseAnonKey.trim())
            .putString("user_id", cfg.userId.trim())
            .putString("username", cfg.username.trim().ifBlank { "android_user" })
            .putString("nickname", cfg.nickname.trim().ifBlank { "Android" })
            .putString("avatar_url", cfg.avatarUrl.trim())
            .apply()
    }

    fun loadConfig(context: Context): SyncUserConfig {
        val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        return SyncUserConfig(
            supabaseUrl = p.getString("supabase_url", "") ?: "",
            supabaseAnonKey = p.getString("supabase_anon", "") ?: "",
            userId = p.getString("user_id", "") ?: "",
            username = p.getString("username", "android_user") ?: "android_user",
            nickname = p.getString("nickname", "Android") ?: "Android",
            avatarUrl = p.getString("avatar_url", "") ?: "",
        )
    }

    fun saveWidgetTrack(
        context: Context,
        title: String,
        artist: String,
        service: String,
        coverBytes: ByteArray?,
    ) {
        val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        p.edit()
            .putString("w_title", title)
            .putString("w_artist", artist)
            .putString("w_service", service)
            .apply()

        if (coverBytes != null) {
            val file = File(context.filesDir, "widget_cover.webp")
            FileOutputStream(file).use { it.write(coverBytes) }
        }
    }

    fun saveIncomingSignal(
        context: Context,
        senderId: String?,
        action: String?,
        avatarBytes: ByteArray?,
    ) {
        val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        if (senderId == null || action == null) {
            p.edit().remove("sig_sender").remove("sig_action").apply()
            return
        }
        p.edit()
            .putString("sig_sender", senderId)
            .putString("sig_action", action)
            .apply()
        if (avatarBytes != null) {
            val file = File(context.filesDir, "sig_avatar.img")
            FileOutputStream(file).use { it.write(avatarBytes) }
        }
    }

    fun saveListenerAvatars(context: Context, blobs: List<ByteArray>) {
        val dir = File(context.filesDir, "listeners").apply { mkdirs() }
        dir.listFiles()?.forEach { it.delete() }
        blobs.take(4).forEachIndexed { idx, bytes ->
            FileOutputStream(File(dir, "l_$idx.img")).use { it.write(bytes) }
        }
    }

    fun loadWidgetState(context: Context): WidgetUiState {
        val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val title = p.getString("w_title", "SyncMusic") ?: "SyncMusic"
        val artist = p.getString("w_artist", "Ожидание трека") ?: "Ожидание трека"
        val service = p.getString("w_service", "yandex") ?: "yandex"

        val coverFile = File(context.filesDir, "widget_cover.webp")
        val coverBmp = if (coverFile.exists()) BitmapFactory.decodeFile(coverFile.absolutePath) else null

        val listenersDir = File(context.filesDir, "listeners")
        val listenerBmps = listenersDir.listFiles()
            ?.sortedBy { it.name }
            ?.mapNotNull { BitmapFactory.decodeFile(it.absolutePath) }
            ?: emptyList()

        val sigSender = p.getString("sig_sender", null)
        val sigAction = p.getString("sig_action", null)
        val sigFile = File(context.filesDir, "sig_avatar.img")
        val signal = if (sigSender != null && sigAction != null) {
            IncomingSignalState(sigSender, sigAction, if (sigFile.exists()) sigFile else null)
        } else {
            null
        }

        return WidgetUiState(
            trackTitle = title,
            trackArtist = artist,
            service = service,
            coverBitmap = coverBmp,
            listenerAvatars = listenerBmps,
            incomingSignal = signal,
        )
    }
}
