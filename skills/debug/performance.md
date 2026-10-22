# Debugging slowness

Logs lie about time. Measure first: a timing harness, the profiler, the query plan, run on the
same input before and after. That measurement is your loop (step 2); bisect commits against it.
The red test asserts a bound ("under 200 ms on 1,000 rows"), not "faster".
