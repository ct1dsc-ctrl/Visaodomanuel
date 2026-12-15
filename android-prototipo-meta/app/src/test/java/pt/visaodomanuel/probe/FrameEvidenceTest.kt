package pt.visaodomanuel.probe
import org.junit.Assert.*
import org.junit.Test
class FrameEvidenceTest {
    @Test fun requiresDistinctDecodedFrames() {
        val ev = FrameEvidence()
        assertFalse(ev.observe(360, 640, 345600, 10, true, false))
        assertFalse(ev.observe(360, 640, 345600, 10, false, true))
        assertFalse(ev.observe(360, 640, 10, 10, false, false))
        assertFalse(ev.observe(360, 640, 345600, 10, false, false))
        assertFalse(ev.observe(360, 640, 345600, 10, false, false))
        assertEquals(1, ev.count)
        for (i in 2..4) assertFalse(ev.observe(360, 640, 345600, i*10L, false, false))
        assertTrue(ev.observe(360, 640, 345600, 50L, false, false))
        assertEquals(5, ev.count)
    }
}
