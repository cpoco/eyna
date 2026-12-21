export function split(strings: readonly string[], splitter: string): string[] {
	const ret = []
	for (const str of strings) {
		const ary = str.split(splitter)
		let i = 0
		const l = ary.length
		for (const s of ary) {
			i++
			if (s !== "") {
				ret.push(s)
			}
			if (i < l) {
				ret.push(splitter)
			}
		}
	}
	return ret
}
