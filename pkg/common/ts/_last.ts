export function last<T>(a: readonly T[] | undefined): T | null {
	return a?.[a.length - 1] ?? null
}
