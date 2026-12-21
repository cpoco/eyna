export function dict<V>(start: number, end: number, func: (i: number) => V | undefined): { [key: string]: V } {
	const obj: { [k: string]: V } = {}
	for (let i = start; i < end; i++) {
		const a = func(i)
		if (a !== undefined) {
			obj[i] = a
		}
	}
	return obj
}
