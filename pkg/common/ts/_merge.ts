import { isArray } from "./_is_array.ts"
import { isDict } from "./_is_dict.ts"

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

function _merge(target: any, key: string, source: unknown, seen: Set<object>) {
	if (key === "__proto__" || key === "constructor" || key === "prototype") {
		return
	}

	if (isDict(source)) {
		if (seen.has(source)) {
			return
		}
		if (Object.hasOwn(target, key) && target[key] === source) {
			return
		}
		if (!Object.hasOwn(target, key) || !isDict(target[key])) {
			target[key] = {}
		}
		const nextTarget: object = target[key]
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
		return
	}

	if (isArray(source)) {
		if (seen.has(source)) {
			return
		}
		if (Object.hasOwn(target, key) && target[key] === source) {
			return
		}
		if (!Object.hasOwn(target, key) || !isArray(target[key])) {
			target[key] = []
		}
		const nextTarget: object = target[key]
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
		return
	}

	if (source === null || typeof source !== "function" && typeof source !== "object" && typeof source !== "symbol") {
		target[key] = source
		return
	}

	target[key] = undefined
}
