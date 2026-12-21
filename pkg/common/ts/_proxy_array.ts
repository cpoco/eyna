interface ProxyArray<T> extends Array<T> {
	readonly first: T | null
	readonly last: T | null
}

export function proxyArray<T>(target: Array<T>): ProxyArray<T> {
	return new Proxy(target, {
		get: (target, prop, receiver) => {
			if (prop === "first") {
				return target[0] ?? null
			}
			if (prop === "last") {
				return target[target.length - 1] ?? null
			}
			return Reflect.get(target, prop, receiver)
		},
		set: (target, prop, value, receiver) => {
			if (prop === "first" || prop === "last") {
				return false
			}
			return Reflect.set(target, prop, value, receiver)
		},
		has: (target, prop) => {
			if (prop === "first" || prop === "last") {
				return true
			}
			return Reflect.has(target, prop)
		},
		defineProperty: (target, prop, attributes) => {
			if (prop === "first" || prop === "last") {
				return false
			}
			return Reflect.defineProperty(target, prop, attributes)
		},
	}) as ProxyArray<T>
}
