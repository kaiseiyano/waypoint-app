/** Thrown by any WaypointApi implementation when an id is unknown. */
export class NotFoundError extends Error {
	constructor(kind: string, id: string) {
		super(`${kind} ${id} not found`);
		this.name = "NotFoundError";
	}
}
