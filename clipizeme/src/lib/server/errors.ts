/** Erreur prévue, transformée par route() en réponse { error } avec ce code HTTP. */
export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
