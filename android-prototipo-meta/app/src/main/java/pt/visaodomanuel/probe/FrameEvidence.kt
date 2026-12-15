package pt.visaodomanuel.probe

/** Does not retain or transmit image bytes. Counts distinct, decoded frames with plausible luminance data. */
internal class FrameEvidence(private val required: Int = 5) {
    var count: Int = 0
        private set
    private var lastTimestamp: Long? = null
    fun observe(width: Int, height: Int, bytesRemaining: Int, timestampUs: Long, compressed: Boolean, codecConfig: Boolean): Boolean {
        if (compressed || codecConfig || width <= 0 || height <= 0 ||
            bytesRemaining.toLong() < width.toLong() * height || timestampUs < 0 ||
            lastTimestamp == timestampUs) return false
        lastTimestamp = timestampUs
        count++
        return count >= required
    }
}
