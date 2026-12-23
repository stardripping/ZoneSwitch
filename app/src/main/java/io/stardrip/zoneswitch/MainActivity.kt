package io.stardrip.zoneswitch

import android.app.StatusBarManager
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.database.ContentObserver
import android.graphics.drawable.Icon
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.View
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import io.stardrip.zoneswitch.databinding.ActivityMainBinding
import io.stardrip.zoneswitch.databinding.CityCardBinding
import rikka.shizuku.Shizuku
import java.time.Instant
import java.util.TimeZone
import kotlin.math.roundToInt

class MainActivity : AppCompatActivity() {
    private lateinit var ui: ActivityMainBinding
    private val main = Handler(Looper.getMainLooper())
    private val ready = Shizuku.OnBinderReceivedListener { refresh() }
    private val lost = Shizuku.OnBinderDeadListener { refresh() }
    private val permissionResult = Shizuku.OnRequestPermissionResultListener { request, result ->
        if (request == PERMISSION) {
            if (result != PackageManager.PERMISSION_GRANTED) toast(R.string.grant_denied)
            refresh()
        }
    }
    private val timeZoneReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            TimeZone.setDefault(null)
            refresh()
        }
    }
    private val autoObserver = object : ContentObserver(main) {
        override fun onChange(selfChange: Boolean) = refresh()
    }
    private val tick = object : Runnable {
        override fun run() {
            val now = Instant.now()
            updateTime(ui.sg, Zones.SG, now)
            updateTime(ui.ny, Zones.NY, now)
            main.postDelayed(this, 1010L - (System.currentTimeMillis() % 1000L))
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        ui = ActivityMainBinding.inflate(layoutInflater)
        setContentView(ui.root)
        val config = resources.configuration
        val light = config.uiMode and Configuration.UI_MODE_NIGHT_MASK != Configuration.UI_MODE_NIGHT_YES
        WindowCompat.getInsetsController(window, ui.root).apply {
            isAppearanceLightStatusBars = light
            isAppearanceLightNavigationBars = light
        }
        ViewCompat.setOnApplyWindowInsetsListener(ui.root) { view, windowInsets ->
            val safe = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val side = ((view.width - dp(540)) / 2).coerceAtLeast(0)
            view.setPadding(maxOf(safe.left, side), safe.top, maxOf(safe.right, side), safe.bottom)
            windowInsets
        }
        setupCard(ui.sg, true)
        setupCard(ui.ny, false)
        ui.connection.setOnClickListener {
            if (SwitchController.access() == Access.READY) {
                dialog(R.string.state_ready, R.string.access_details)
            } else connect()
        }
        ui.toggle.setOnClickListener { perform(Action.TOGGLE) }
        ui.restore.setOnClickListener { perform(Action.AUTOMATIC) }
        ui.addTile.setOnClickListener { addTile() }
        ui.addWidget.setOnClickListener { addWidget() }
    }

    private fun setupCard(card: CityCardBinding, sg: Boolean) {
        val bg = getColor(if (sg) R.color.sg_bg else R.color.ny_bg)
        val ink = getColor(if (sg) R.color.sg_ink else R.color.ny_ink)
        val soft = getColor(if (sg) R.color.sg_ink_soft else R.color.ny_ink_soft)
        val accent = getColor(if (sg) R.color.sg_accent else R.color.ny_accent)
        card.root.setCardBackgroundColor(bg)
        card.root.strokeColor = accent
        card.city.setText(if (sg) R.string.singapore else R.string.new_york)
        card.city.setTextColor(ink)
        card.time.setTextColor(ink)
        card.date.setTextColor(soft)
        card.seconds.setTextColor(soft)
        card.current.setTextColor(bg)
        card.current.setBackgroundResource(if (sg) R.drawable.pill_sg else R.drawable.pill_ny)
        card.scene.setImageResource(if (sg) R.drawable.city_sg else R.drawable.city_ny)
        val config = resources.configuration
        if (config.screenWidthDp < 360 || config.fontScale > 1.15f) {
            card.scene.alpha = 0.58f
            card.time.textSize = 38f
            card.date.textSize = 12f
        }
        if (config.fontScale > 1.32f || config.screenWidthDp < 310) {
            card.scene.visibility = View.GONE
            card.seconds.visibility = View.GONE
        }
        card.root.setOnClickListener {
            perform(if (sg) Action.SINGAPORE else Action.NEW_YORK)
        }
    }

    override fun onStart() {
        super.onStart()
        Shizuku.addBinderReceivedListenerSticky(ready)
        Shizuku.addBinderDeadListener(lost)
        Shizuku.addRequestPermissionResultListener(permissionResult)
        ContextCompat.registerReceiver(this, timeZoneReceiver, IntentFilter(Intent.ACTION_TIMEZONE_CHANGED),
            ContextCompat.RECEIVER_NOT_EXPORTED)
        contentResolver.registerContentObserver(Settings.Global.getUriFor(Settings.Global.AUTO_TIME_ZONE),
            false, autoObserver)
        tick.run()
        refresh()
    }

    override fun onResume() {
        super.onResume()
        refresh()
    }

    override fun onStop() {
        main.removeCallbacks(tick)
        contentResolver.unregisterContentObserver(autoObserver)
        unregisterReceiver(timeZoneReceiver)
        Shizuku.removeBinderReceivedListener(ready)
        Shizuku.removeBinderDeadListener(lost)
        Shizuku.removeRequestPermissionResultListener(permissionResult)
        super.onStop()
    }

    private fun dp(value: Int) = (resources.displayMetrics.density * value).roundToInt()

    private fun updateTime(card: CityCardBinding, id: String, now: Instant) {
        val t = Zones.read(id, now)
        if (card.time.text.toString() != t.hm) card.time.text = t.hm
        card.seconds.text = t.seconds
        val info = getString(R.string.time_detail, t.date, t.offset)
        if (card.date.text.toString() != info) card.date.text = info
    }

    private fun refresh() {
        if (isDestroyed || isFinishing) return
        val access = SwitchController.access()
        val online = access == Access.READY
        val zone = SwitchController.currentId()
        val auto = Settings.Global.getInt(contentResolver, Settings.Global.AUTO_TIME_ZONE, 0) == 1
        val inSG = Zones.matches(zone, Zones.SG)
        val inNY = Zones.matches(zone, Zones.NY)
        val busy = SwitchController.busy
        setSelected(ui.sg, inSG, busy)
        setSelected(ui.ny, inNY, busy)
        ui.connection.setText(when (access) {
            Access.STOPPED -> R.string.state_offline
            Access.PERMISSION -> R.string.state_denied
            Access.READY -> R.string.state_ready
        })
        val link = getColor(if (online) R.color.chip_text else R.color.alert_text)
        ui.connection.setTextColor(link)
        ui.connection.iconTint = ColorStateList.valueOf(link)
        ui.connection.backgroundTintList = ColorStateList.valueOf(getColor(if (online) R.color.chip else R.color.alert))
        ui.hint.text = when {
            access == Access.STOPPED -> getString(R.string.guide_start)
            access == Access.PERMISSION -> getString(R.string.guide_permission)
            auto -> getString(R.string.auto_on)
            !inSG && !inNY -> getString(R.string.system_zone, Zones.city(zone))
            else -> getString(R.string.auto_off)
        }
        ui.toggle.text = when {
            busy -> getString(R.string.busy)
            access == Access.STOPPED -> getString(R.string.open_manager)
            access == Access.PERMISSION -> getString(R.string.grant)
            else -> getString(R.string.toggle, Zones.city(Zones.next(zone)))
        }
        ui.toggle.setIconResource(if (online) R.drawable.ic_switch else 0)
        ui.toggle.isEnabled = !busy
        ui.restore.setText(if (auto) R.string.auto_active else R.string.restore)
        ui.restore.isEnabled = !busy && online && !auto
    }

    private fun setSelected(card: CityCardBinding, selected: Boolean, busy: Boolean) {
        card.current.visibility = if (selected) View.VISIBLE else View.GONE
        card.root.strokeWidth = if (selected) dp(2) else 0
        card.root.isClickable = !busy && !selected
        card.root.isFocusable = card.root.isClickable
    }

    private fun perform(action: Action) {
        if (SwitchController.access() != Access.READY) {
            connect()
            return
        }
        SwitchController.submit(this, action) {
            refresh()
        }
        refresh()
    }

    private fun connect() {
        try {
            when (SwitchController.access()) {
                Access.STOPPED -> openManager()
                Access.PERMISSION -> if (Shizuku.shouldShowRequestPermissionRationale()) {
                    MaterialAlertDialogBuilder(this)
                        .setTitle(R.string.grant)
                        .setMessage(R.string.grant_manually)
                        .setPositiveButton(R.string.open_manager) { _, _ -> openManager() }
                        .setNegativeButton(android.R.string.cancel, null)
                        .show()
                } else Shizuku.requestPermission(PERMISSION)
                Access.READY -> refresh()
            }
        } catch (_: RuntimeException) {
            refresh()
            toast(R.string.guide_start)
        }
    }

    private fun openManager() {
        val manager = packageManager.getLaunchIntentForPackage("moe.shizuku.privileged.api")
        if (manager == null || runCatching { startActivity(manager) }.isFailure) {
            dialog(R.string.open_manager, R.string.not_installed)
        }
    }

    private fun addTile() {
        if (Build.VERSION.SDK_INT >= 33) {
            try {
                val manager = getSystemService(StatusBarManager::class.java)
                if (manager != null) {
                    manager.requestAddTileService(ComponentName(this, ZoneTile::class.java),
                        getString(R.string.tile_name), Icon.createWithResource(this, R.drawable.ic_switch),
                        mainExecutor) { code ->
                        if (!isFinishing && !isDestroyed) {
                            when (code) {
                                StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ADDED -> toast(R.string.tile_added)
                                StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED -> toast(R.string.tile_present)
                                StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_NOT_ADDED -> Unit
                                else -> dialog(R.string.add_tile, R.string.tile_manual)
                            }
                        }
                    }
                    return
                }
            } catch (_: RuntimeException) {
                // Some vendor implementations don't support the request dialog.
            }
        }
        dialog(R.string.add_tile, R.string.tile_manual)
    }

    private fun addWidget() {
        val requested = runCatching {
            val manager = AppWidgetManager.getInstance(this)
            manager.isRequestPinAppWidgetSupported &&
                manager.requestPinAppWidget(ComponentName(this, ZoneWidget::class.java), null, null)
        }.getOrDefault(false)
        if (!requested) dialog(R.string.add_widget, R.string.widget_manual)
    }

    private fun dialog(title: Int, message: Int) {
        MaterialAlertDialogBuilder(this).setTitle(title).setMessage(message)
            .setPositiveButton(R.string.ok, null).show()
    }

    private fun toast(message: Int) = Toast.makeText(this, message, Toast.LENGTH_SHORT).show()

    companion object { private const val PERMISSION = 101 }
}
