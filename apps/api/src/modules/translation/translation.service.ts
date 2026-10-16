import { type SignsToTextRequest, type SignsToTextResponse, signsToText, type TextToSignsResponse, textToSigns } from "@senas/shared"
import { Context, Effect, Layer } from "effect"
import { ValidationError } from "../../shared/errors"

export const MAX_TEXT_LENGTH = 2000
export const MAX_SIGN_TOKENS = 500

export interface TranslationServiceShape {
  readonly textToSigns: (text: string) => Effect.Effect<TextToSignsResponse, ValidationError>
  readonly signsToText: (request: SignsToTextRequest) => Effect.Effect<SignsToTextResponse, ValidationError>
}

export class TranslationService extends Context.Tag("@senas/api/TranslationService")<TranslationService, TranslationServiceShape>() {
  static readonly Live = Layer.succeed(TranslationService, {
    textToSigns: (text) =>
      text.length > MAX_TEXT_LENGTH
        ? Effect.fail(new ValidationError({ message: `El texto no puede superar ${MAX_TEXT_LENGTH} caracteres.` }))
        : Effect.sync(() => textToSigns(text)),
    signsToText: (request) =>
      request.tokens.length > MAX_SIGN_TOKENS
        ? Effect.fail(new ValidationError({ message: `Se admiten como máximo ${MAX_SIGN_TOKENS} señas.` }))
        : Effect.sync(() => signsToText(request)),
  })
}
