package com.syncmusic.app

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.syncmusic.app.data.SyncConfigStore
import com.syncmusic.app.data.SyncUserConfig
import com.syncmusic.app.realtime.SupabaseRealtimeBridge
import com.syncmusic.app.widget.SyncMusicWidgetReceiver

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            SyncMusicSetupScreen()
        }
    }

    @Composable
    private fun SyncMusicSetupScreen() {
        val initial = remember { SyncConfigStore.loadConfig(this) }
        var url by remember { mutableStateOf(initial.supabaseUrl) }
        var anon by remember { mutableStateOf(initial.supabaseAnonKey) }
        var userId by remember { mutableStateOf(initial.userId) }
        var nickname by remember { mutableStateOf(initial.nickname) }
        var username by remember { mutableStateOf(initial.username) }
        var savedMsg by remember { mutableStateOf("") }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(Color(0xFF070709))
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Spacer(Modifier.height(16.dp))
            Text("SyncMusic Android", color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.ExtraBold)

            Button(
                onClick = {
                    startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                },
                modifier = Modifier.fillMaxWidth().height(50.dp),
                shape = RoundedCornerShape(16.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Color.White, contentColor = Color.Black),
            ) {
                Text("Разрешить чтение музыки из уведомлений", fontWeight = FontWeight.SemiBold)
            }

            Button(
                onClick = {
                    val awm = AppWidgetManager.getInstance(this@MainActivity)
                    val provider = ComponentName(this@MainActivity, SyncMusicWidgetReceiver::class.java)
                    if (awm.isRequestPinAppWidgetSupported) {
                        awm.requestPinAppWidget(provider, null, null)
                    }
                },
                modifier = Modifier.fillMaxWidth().height(48.dp),
                shape = RoundedCornerShape(16.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF1D1D26), contentColor = Color.White),
            ) {
                Text("Добавить виджет на главный экран")
            }

            OutlinedTextField(
                value = url,
                onValueChange = { url = it },
                label = { Text("Supabase Project URL") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
            )
            OutlinedTextField(
                value = anon,
                onValueChange = { anon = it },
                label = { Text("Supabase Anon Key") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
            )
            OutlinedTextField(
                value = userId,
                onValueChange = { userId = it },
                label = { Text("Ваш User UUID (из профиля)") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
            )
            OutlinedTextField(
                value = nickname,
                onValueChange = { nickname = it },
                label = { Text("Никнейм") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
            )
            OutlinedTextField(
                value = username,
                onValueChange = { username = it },
                label = { Text("Username (без @)") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
            )

            Button(
                onClick = {
                    SyncConfigStore.saveConfig(
                        this@MainActivity,
                        SyncUserConfig(
                            supabaseUrl = url,
                            supabaseAnonKey = anon,
                            userId = userId,
                            username = username,
                            nickname = nickname,
                            avatarUrl = initial.avatarUrl,
                        ),
                    )
                    SupabaseRealtimeBridge.ensureConnected(applicationContext)
                    savedMsg = "Подключено к эфиру"
                },
                modifier = Modifier.fillMaxWidth().height(50.dp),
                shape = RoundedCornerShape(16.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFFFCC00), contentColor = Color.Black),
            ) {
                Text("Сохранить и запустить трансляцию", fontWeight = FontWeight.Bold)
            }

            if (savedMsg.isNotEmpty()) {
                Text(savedMsg, color = Color(0xFF1ED760), fontSize = 13.sp)
            }
        }
    }
}
