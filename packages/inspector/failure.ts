export class ReviewError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}
