package io.stardrip.zoneswitch

import java.time.Instant
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale

object Zones {
    const val SG = "Asia/Singapore"
    const val NY = "America/New_York"

    fun next(current: String) = when (current) {
        SG, "Singapore" -> NY
        else -> SG
    }

    fun matches(id: String, target: String) = id == target ||
        (id == "Singapore" && target == SG) || (id == "US/Eastern" && target == NY)

    fun city(id: String) = when {
        matches(id, SG) -> "新加坡"
        matches(id, NY) -> "纽约"
        else -> id.substringAfterLast('/').replace('_', ' ')
    }

    private val clock = DateTimeFormatter.ofPattern("HH:mm", Locale.ROOT)
    private val seconds = DateTimeFormatter.ofPattern("ss", Locale.ROOT)
    private val day = DateTimeFormatter.ofPattern("M月d日  E", Locale.SIMPLIFIED_CHINESE)

    fun read(id: String, now: Instant): CityTime {
        val time = ZonedDateTime.ofInstant(now, ZoneId.of(id))
        return CityTime(clock.format(time), seconds.format(time), day.format(time), offset(time))
    }

    private fun offset(time: ZonedDateTime): String {
        val minutes = time.offset.totalSeconds / 60
        val sign = if (minutes >= 0) "+" else "−"
        val m = kotlin.math.abs(minutes)
        return "UTC" + sign + (m / 60) + if (m % 60 == 0) "" else ":%02d".format(Locale.ROOT, m % 60)
    }
}

data class CityTime(val hm: String, val seconds: String, val date: String, val offset: String)

enum class Action(val code: Int) {
    TOGGLE(1), SINGAPORE(2), NEW_YORK(3), AUTOMATIC(4)
}

enum class Outcome(val code: Int, val message: String) {
    SINGAPORE(1, "已切换至新加坡"),
    NEW_YORK(2, "已切换至纽约"),
    AUTOMATIC(3, "已恢复自动时区"),
    READ_FAILED(4, "无法读取系统时区，未执行切换"),
    AUTO_FAILED(5, "系统未允许更改自动时区"),
    ZONE_FAILED(6, "系统未接受目标时区，请检查系统限制"),
    CHECK_SETTINGS(7, "无法确认最终状态，请检查系统日期和时间设置"),
    UNAVAILABLE(8, "请先启动 Shizuku"),
    NEED_ACCESS(9, "请打开「时区切换」并授权 Shizuku"),
    CONNECT_FAILED(10, "未能连接 Shizuku 服务，请重新启动 Shizuku"),
    BUSY(11, "正在切换，请稍候");

    val zoneId: String? get() = when (this) {
        SINGAPORE -> Zones.SG
        NEW_YORK -> Zones.NY
        else -> null
    }
}

interface ZonePort {
    fun zoneId(): String?
    fun automatic(): Boolean?
    fun setAutomatic(enabled: Boolean)
    fun setZone(id: String)
}

/** Results are based on fresh reads, never just a command's exit status. */
class ZoneEngine(private val device: ZonePort) {
    fun perform(action: Action): Outcome {
        val wasAutomatic = device.automatic() ?: return Outcome.READ_FAILED
        if (action == Action.AUTOMATIC) {
            if (!wasAutomatic) device.setAutomatic(true)
            return when (device.automatic()) {
                true -> Outcome.AUTOMATIC
                false -> Outcome.AUTO_FAILED
                null -> Outcome.CHECK_SETTINGS
            }
        }
        val original = device.zoneId()?.takeIf { it.isNotBlank() } ?: return Outcome.READ_FAILED
        val target = when (action) {
            Action.TOGGLE -> Zones.next(original)
            Action.SINGAPORE -> Zones.SG
            Action.NEW_YORK -> Zones.NY
            else -> return Outcome.READ_FAILED
        }
        if (wasAutomatic) {
            device.setAutomatic(false)
            when (device.automatic()) {
                true -> return Outcome.AUTO_FAILED
                null -> return restoreAuto(Outcome.CHECK_SETTINGS)
                false -> Unit
            }
        }
        if (original != target) device.setZone(target)
        val after = device.zoneId()
        val auto = device.automatic()
        if (after == target && auto == false) {
            return if (target == Zones.SG) Outcome.SINGAPORE else Outcome.NEW_YORK
        }

        // Don't override a concurrent manual change. Only undo our own auto-time-zone toggle.
        val failure = if (after == original && auto == false) Outcome.ZONE_FAILED else Outcome.CHECK_SETTINGS
        return if (wasAutomatic && auto != true) restoreAuto(failure) else failure
    }

    private fun restoreAuto(failure: Outcome): Outcome {
        device.setAutomatic(true)
        return if (device.automatic() == true) failure else Outcome.CHECK_SETTINGS
    }
}
