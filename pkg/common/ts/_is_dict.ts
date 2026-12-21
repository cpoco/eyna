export function isDict(v: unknown): v is { [k: string]: unknown } {
	if (typeof v !== "object" || v === null) {
		return false
	}
	const proto = Object.getPrototypeOf(v)
	return proto === Object.prototype || proto === null
}
