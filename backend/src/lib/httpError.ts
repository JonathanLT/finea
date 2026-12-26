import { translate, type Language, type MessageKey, type MessageParams } from "./i18n.js";

/** `message` is the French text; errorHandler words it in the caller's language. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    private readonly key: MessageKey,
    private readonly params?: MessageParams
  ) {
    super(translate("fr", key, params));
    this.name = "HttpError";
  }

  messageIn(language: Language): string {
    return translate(language, this.key, this.params);
  }
}
