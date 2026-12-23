package io.stardrip.zoneswitch

import android.app.KeyguardManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import java.util.TimeZone

class ZoneWidget : AppWidgetProvider() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_TIMEZONE_CHANGED) {
            TimeZone.setDefault(null)
            refresh(context, intent.getStringExtra("time-zone") ?: SwitchController.currentId())
        } else super.onReceive(context, intent)
    }

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        manager.updateAppWidget(ids, views(context, SwitchController.currentId()))
    }

    companion object {
        const val TAP = "io.stardrip.zoneswitch.TOGGLE"

        fun refresh(context: Context, id: String) {
            val mgr = AppWidgetManager.getInstance(context) ?: return
            val ids = mgr.getAppWidgetIds(ComponentName(context, ZoneWidget::class.java))
            if (ids.isNotEmpty()) mgr.updateAppWidget(ids, views(context, id))
        }

        private fun views(context: Context, id: String): RemoteViews {
            val intent = Intent(context, WidgetTapReceiver::class.java).setAction(TAP)
            val tap = PendingIntent.getBroadcast(context, 100, intent,
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val city = Zones.city(id)
            val bg = if (Zones.matches(id, Zones.NY)) R.drawable.widget_ny else R.drawable.widget_sg
            return RemoteViews(context.packageName, R.layout.widget).apply {
                setInt(android.R.id.background, "setBackgroundResource", bg)
                setTextViewText(R.id.widgetCity, city)
                setContentDescription(android.R.id.background,
                    context.getString(R.string.switch_description, city, Zones.city(Zones.next(id))))
                setOnClickPendingIntent(android.R.id.background, tap)
            }
        }
    }
}

// The widget tap is a private, explicit, immutable PendingIntent. No public switching intents.
class WidgetTapReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != ZoneWidget.TAP) return
        if (context.getSystemService(KeyguardManager::class.java)?.isDeviceLocked == true) return
        val pending = goAsync()
        SwitchController.submit(context, Action.TOGGLE) { pending.finish() }
    }
}
