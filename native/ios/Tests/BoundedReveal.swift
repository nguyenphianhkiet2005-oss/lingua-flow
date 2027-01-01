// AX queries can take several seconds each on loaded simulators. A Swift
// for-where loop keeps evaluating the expensive predicate after success.
// Count only real scroll attempts, and return immediately when a live
// hittability query succeeds. The final query is still required after the
// last allowed swipe; no coordinate taps, guessed visibility or retries.
func boundedReveal(maxSwipes: Int, isHittable: () -> Bool,
                           swipe: () -> Void) -> Bool {
    for _ in 0..<maxSwipes {
        if isHittable() { return true }
        swipe()
    }
    return isHittable()
}
