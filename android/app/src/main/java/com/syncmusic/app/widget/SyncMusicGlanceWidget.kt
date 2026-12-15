package com.syncmusic.app.widget

import android.content.Context
import android.graphics.BitmapFactory
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.action.ActionParameters
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.ContentScale
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.layout.width
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import com.syncmusic.app.data.SyncConfigStore
import com.syncmusic.app.data.WidgetUiState
import com.syncmusic.app.service.MusicCaptureService

class SyncMusicWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = SyncMusicGlanceWidget()
}

class AcceptFriendSignalAction : ActionCallback {
    override suspend fun onAction(
        context: Context,
        glanceId: GlanceId,
        parameters: ActionParameters,
    ) {
        val state = SyncConfigStore.loadWidgetState(context)
        state.incomingSignal?.let { signal ->
            MusicCaptureService.executeHostControl(signal.action)
            SyncConfigStore.saveIncomingSignal(context, null, null, null)
            SyncMusicGlanceWidget().update(context, glanceId)
        }
    }
}

class SyncMusicGlanceWidget : GlanceAppWidget() {

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val state = SyncConfigStore.loadWidgetState(context)
        provideContent {
            WidgetBody(state)
        }
    }

    @Composable
    private fun WidgetBody(state: WidgetUiState) {
        Box(
            modifier = GlanceModifier
                .fillMaxSize()
                .cornerRadius(26.dp)
                .background(Color(0xFF101016)),
            contentAlignment = Alignment.BottomStart,
        ) {
            if (state.coverBitmap != null) {
                Image(
                    provider = ImageProvider(state.coverBitmap),
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = GlanceModifier.fillMaxSize().cornerRadius(26.dp),
                )
            }

            Column(
                modifier = GlanceModifier
                    .fillMaxWidth()
                    .background(Color(0xA6070709))
                    .padding(12.dp),
            ) {
                Row(
                    modifier = GlanceModifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    // Круглые аватарки подключённых слушателей (строго БЕЗ ников)
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        state.listenerAvatars.take(4).forEach { bmp ->
                            Image(
                                provider = ImageProvider(bmp),
                                contentDescription = null,
                                contentScale = ContentScale.Crop,
                                modifier = GlanceModifier.size(26.dp).cornerRadius(13.dp),
                            )
                            Spacer(GlanceModifier.width(4.dp))
                        }
                    }

                    Spacer(GlanceModifier.defaultWeight())

                    // Всплывающая круглая аватарка друга с микро-бейджем ⏸ / ⏭ (БЕЗ текста)
                    val sig = state.incomingSignal
                    if (sig != null) {
                        val sigBmp = sig.avatarFile?.let { BitmapFactory.decodeFile(it.absolutePath) }
                        Box(
                            modifier = GlanceModifier
                                .size(38.dp)
                                .cornerRadius(19.dp)
                                .background(Color(0x40FFFFFF))
                                .clickable(actionRunCallback<AcceptFriendSignalAction>()),
                            contentAlignment = Alignment.BottomEnd,
                        ) {
                            if (sigBmp != null) {
                                Image(
                                    provider = ImageProvider(sigBmp),
                                    contentDescription = null,
                                    contentScale = ContentScale.Crop,
                                    modifier = GlanceModifier.size(36.dp).cornerRadius(18.dp),
                                )
                            }
                            Text(
                                text = if (sig.action == "pause_req") "⏸" else "⏭",
                                style = TextStyle(
                                    color = ColorProvider(Color.White),
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                ),
                            )
                        }
                    }
                }

                Spacer(GlanceModifier.height(6.dp))
                Text(
                    text = state.trackTitle,
                    style = TextStyle(
                        color = ColorProvider(Color.White),
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                    ),
                    maxLines = 1,
                )
                Text(
                    text = state.trackArtist,
                    style = TextStyle(
                        color = ColorProvider(Color(0xB3FFFFFF)),
                        fontSize = 12.sp,
                    ),
                    maxLines = 1,
                )
            }
        }
    }
}
