package io.stardrip.zoneswitch

import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import rikka.shizuku.Shizuku

class ZoneTile : TileService() {
    private var listening = false
    private val onReady = Shizuku.OnBinderReceivedListener { render() }
    private val onDead = Shizuku.OnBinderDeadListener { render() }

    override fun onStartListening() {
        super.onStartListening()
        if (!listening) {
            listening = true
            Shizuku.addBinderReceivedListener(onReady)
            Shizuku.addBinderDeadListener(onDead)
        }
        render()
    }

    override fun onStopListening() {
        listening = false
        Shizuku.removeBinderReceivedListener(onReady)
        Shizuku.removeBinderDeadListener(onDead)
        super.onStopListening()
    }

    override fun onClick() {
        super.onClick()
        if (isLocked && isSecure) unlockAndRun { toggle() } else toggle()
    }

    private fun toggle() {
        SwitchController.submit(this, Action.TOGGLE) { outcome ->
            render(outcome.zoneId ?: SwitchController.currentId())
        }
        render()
    }

    private fun render(id: String = SwitchController.currentId()) {
        if (!listening) return
        val tile = qsTile ?: return
        val city = Zones.city(id)
        val target = Zones.city(Zones.next(id))
        val access = SwitchController.access()
        val detail = when {
            SwitchController.busy -> getString(R.string.busy)
            access == Access.STOPPED -> getString(R.string.state_offline)
            access == Access.PERMISSION -> getString(R.string.state_denied)
            else -> getString(R.string.toggle, target)
        }
        tile.label = city
        if (Build.VERSION.SDK_INT >= 29) tile.subtitle = detail
        tile.contentDescription = "$city · $detail"
        tile.state = if (access == Access.READY && Zones.matches(id, Zones.NY)) {
            Tile.STATE_ACTIVE
        } else Tile.STATE_INACTIVE
        tile.updateTile()
    }
}
