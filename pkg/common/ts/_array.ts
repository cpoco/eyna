export function array<V>(start: number, end: number, func: (i: number) => V | undefined): V[] {
	const ary: V[] = []
	for (let i = start; i < end; i++) {
		const a = func(i)
		if (a !== undefined) {
			ary.push(a)
		}
	}
	return ary
}
