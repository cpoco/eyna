export function first<T>(a: readonly T[] | undefined): T | null {
	return a?.[0] ?? null
}
