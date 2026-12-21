import { isArray } from "./_is_array.ts"
import { isDict } from "./_is_dict.ts"

type MergeTarget = { [k: string]: unknown } | unknown[]

export function merge(target: unknown, source: unknown) {
	if (target === source) {
		return
	}
	if ((isDict(target) && isDict(source)) || (isArray(target) && isArray(source))) {
		const seen = new Set<object>([target, source])
		for (const [k, v] of Object.entries(source)) {
			_merge(target, k, v, seen)
		}
	}
}

function _merge(target: MergeTarget, key: string, source: unknown, seen: Set<object>) {
	if (key === "__proto__" || key === "constructor" || key === "prototype") {
		return
	}

	if (isDict(source)) {
		_mergeContainer(target, key, source, isDict, () => ({}), seen)
		return
	}

	if (isArray(source)) {
		_mergeContainer(target, key, source, isArray, () => [], seen)
		return
	}

	const record = target as Record<string, unknown>
	if (source === null || typeof source !== "function" && typeof source !== "object" && typeof source !== "symbol") {
		record[key] = source
		return
	}

	record[key] = undefined
}

function _mergeContainer<T extends MergeTarget>(
	target: MergeTarget,
	key: string,
	source: T,
	isSameType: (v: unknown) => v is T,
	createEmpty: () => T,
	seen: Set<object>,
) {
	if (seen.has(source)) {
		return
	}
	const record = target as Record<string, unknown>
	const hasOwn = Object.hasOwn(target, key)
	const current = hasOwn ? record[key] : undefined
	if (hasOwn && current === source) {
		return
	}
	let nextTarget: T
	if (hasOwn && isSameType(current)) {
		nextTarget = current
	}
	else {
		nextTarget = createEmpty()
		record[key] = nextTarget
	}
	const addedTarget = !seen.has(nextTarget)
	seen.add(source)
	if (addedTarget) {
		seen.add(nextTarget)
	}
	try {
		for (const [k, v] of Object.entries(source)) {
			_merge(nextTarget, k, v, seen)
		}
	}
	finally {
		seen.delete(source)
		if (addedTarget) {
			seen.delete(nextTarget)
		}
	}
}
