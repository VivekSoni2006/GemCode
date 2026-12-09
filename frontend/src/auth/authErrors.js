export function getAuthErrorMessage(error, action) {
  const response = error?.response;
  const data = response?.data;

  if (typeof data?.error === "string" && data.error.trim()) {
    if (data.error.toLowerCase() === "invalid credentials") {
      return "Email or password is incorrect.";
    }

    return data.error;
  }

  if (typeof data?.error?.message === "string" && data.error.message.trim()) {
    return data.error.message;
  }

  if (Array.isArray(data?.errors)) {
    const messages = data.errors
      .map((item) => item?.msg)
      .filter((message) => typeof message === "string" && message.trim());

    if (messages.length) {
      return messages.join(" ");
    }
  }

  if (!response) {
    return "Could not reach GemCode. Check your connection and try again.";
  }

  return `Could not ${action}. Check your details and try again.`;
}
