
export type IReadonlySetOMap<T> = T extends Set<infer U>
	? ReadonlySet<U>
	: T extends Map<infer K, infer V>
		? ReadonlyMap<K, V>
		: never;

export function newReadonlySet<T>(value: Iterable<T>): ReadonlySet<T>
{
	return new Set(value);
}

export function newReadonlyMap<K, V>(value: Iterable<[K, V]>): ReadonlyMap<K, V>
{
	return new Map(value);
}

export type IValueOfSet<T> = T extends Set<infer U> ? U : never;
