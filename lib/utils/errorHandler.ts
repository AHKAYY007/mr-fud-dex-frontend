import toast from "react-hot-toast";

export function handleError(
  error: unknown,
  defaultMessage = "An error occurred",
): string {
  if (error instanceof Error) {
    toast.error(error.message);
    return error.message;
  }
  const message = defaultMessage;
  toast.error(message);
  return message;
}
