// datetime-local values are in the editor's timezone. Send absolute times to the server.
export function eventFormData(form: HTMLFormElement) {
    const data = new FormData(form);
    for (const field of ["startAt", "endAt"]) {
        const value = data.get(field);
        if (typeof value === "string" && value) data.set(field, new Date(value).toISOString());
    }
    return data;
}
