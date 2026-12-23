package io.stardrip.zoneswitch

import org.junit.Assert.*
import org.junit.Test
import java.time.Instant

class ZoneEngineTest {
    private class Fake(var id: String? = Zones.SG, var auto: Boolean? = false) : ZonePort {
        val writes = mutableListOf<String>()
        var allowAuto = true
        var allowZone = true
        var allowRestore = true
        var loseRead = false
        var resetBySystem = false
        override fun zoneId() = id
        override fun automatic() = auto
        override fun setZone(id: String) {
            writes += id
            if (allowZone) this.id = id
            if (loseRead) this.id = null
            if (resetBySystem) auto = true
        }
        override fun setAutomatic(enabled: Boolean) {
            writes += "auto=$enabled"
            if (allowAuto && (!enabled || allowRestore)) auto = enabled
        }
        fun run(action: Action = Action.TOGGLE) = ZoneEngine(this).perform(action)
    }

    @Test fun roundTrip() {
        val f = Fake()
        assertEquals(Outcome.NEW_YORK, f.run())
        assertEquals(Outcome.SINGAPORE, f.run())
        assertEquals(listOf(Zones.NY, Zones.SG), f.writes)
    }

    @Test fun readExternalChangeOnEachTap() {
        val f = Fake()
        f.run()
        f.id = Zones.SG
        assertEquals(Outcome.NEW_YORK, f.run())
    }

    @Test fun thirdZoneDefaultsToSingapore() {
        val f = Fake("Asia/Shanghai")
        assertEquals(Outcome.SINGAPORE, f.run())
        assertEquals(Zones.SG, f.id)
    }

    @Test fun explicitlyChooseNewYorkFromThirdZone() {
        assertEquals(Outcome.NEW_YORK, Fake("Europe/London").run(Action.NEW_YORK))
    }

    @Test fun aliases() {
        assertEquals(Outcome.NEW_YORK, Fake("Singapore").run())
        assertTrue(Zones.matches("US/Eastern", Zones.NY))
        assertEquals(Outcome.SINGAPORE, Fake("US/Eastern").run())
    }

    @Test fun disablesAutoBeforeWrite() {
        val f = Fake(auto = true)
        assertEquals(Outcome.NEW_YORK, f.run())
        assertEquals(listOf("auto=false", Zones.NY), f.writes)
        assertEquals(false, f.auto)
    }

    @Test fun noWriteToAlreadySelectedZone() {
        val f = Fake()
        assertEquals(Outcome.SINGAPORE, f.run(Action.SINGAPORE))
        assertTrue(f.writes.isEmpty())
    }

    @Test fun explicitSingaporeWithAutomaticOn() {
        val f = Fake(auto = true)
        assertEquals(Outcome.SINGAPORE, f.run(Action.SINGAPORE))
        assertEquals(listOf("auto=false"), f.writes)
    }

    @Test fun restoreDoesNotWriteZoneAndIsIdempotent() {
        val f = Fake(Zones.NY)
        assertEquals(Outcome.AUTOMATIC, f.run(Action.AUTOMATIC))
        assertEquals(Outcome.AUTOMATIC, f.run(Action.AUTOMATIC))
        assertEquals(listOf("auto=true"), f.writes)
    }

    @Test fun noZoneChangeIfCannotDisableAuto() {
        val f = Fake(auto = true).apply { allowAuto = false }
        assertEquals(Outcome.AUTO_FAILED, f.run())
        assertEquals(listOf("auto=false"), f.writes)
    }

    @Test fun failedZoneWriteReenablesAuto() {
        val f = Fake(auto = true).apply { allowZone = false }
        assertEquals(Outcome.ZONE_FAILED, f.run())
        assertEquals(listOf("auto=false", Zones.NY, "auto=true"), f.writes)
        assertEquals(true, f.auto)
    }

    @Test fun failedZoneWriteKeepsManualMode() {
        val f = Fake().apply { allowZone = false }
        assertEquals(Outcome.ZONE_FAILED, f.run())
        assertEquals(listOf(Zones.NY), f.writes)
    }

    @Test fun failureToRollbackIsNotSilent() {
        val f = Fake(auto = true).apply { allowZone = false; allowRestore = false }
        assertEquals(Outcome.CHECK_SETTINGS, f.run())
    }

    @Test fun refusesToGuessWhenReadingFails() {
        for (f in listOf(Fake(id = null), Fake(id = ""), Fake(auto = null))) {
            assertEquals(Outcome.READ_FAILED, f.run())
            assertTrue(f.writes.isEmpty())
        }
    }

    @Test fun unknownFinalZoneIsNotSuccess() {
        assertEquals(Outcome.CHECK_SETTINGS, Fake().apply { loseRead = true }.run())
    }

    @Test fun concurrentModeChangeIsDetected() {
        assertEquals(Outcome.CHECK_SETTINGS, Fake().apply { resetBySystem = true }.run())
    }

    @Test fun deniesFailedRestore() {
        val f = Fake().apply { allowRestore = false }
        assertEquals(Outcome.AUTO_FAILED, f.run(Action.AUTOMATIC))
    }

    @Test fun clocksShareAnInstantAcrossMidnight() {
        val instant = Instant.parse("2026-12-22T16:30:01Z")
        val sg = Zones.read(Zones.SG, instant)
        val ny = Zones.read(Zones.NY, instant)
        assertEquals("00:30", sg.hm)
        assertEquals("11:30", ny.hm)
        assertEquals("01", ny.seconds)
        assertNotEquals(sg.date, ny.date)
        assertEquals("UTC+8", sg.offset)
        assertEquals("UTC−5", ny.offset)
    }

    @Test fun newYorkSpringForward() {
        val before = Zones.read(Zones.NY, Instant.parse("2026-03-08T06:59:59Z"))
        val after = Zones.read(Zones.NY, Instant.parse("2026-03-08T07:00:00Z"))
        assertEquals("01:59", before.hm)
        assertEquals("03:00", after.hm)
        assertEquals("UTC−4", after.offset)
    }

    @Test fun newYorkFallBack() {
        val before = Zones.read(Zones.NY, Instant.parse("2026-11-01T05:59:59Z"))
        val after = Zones.read(Zones.NY, Instant.parse("2026-11-01T06:00:00Z"))
        assertEquals("01:59", before.hm)
        assertEquals("01:00", after.hm)
        assertEquals("UTC−5", after.offset)
    }

    @Test fun stableIpcCodes() {
        assertEquals(Action.entries.size, Action.entries.map { it.code }.distinct().size)
        assertEquals(Outcome.entries.size, Outcome.entries.map { it.code }.distinct().size)
    }
}
