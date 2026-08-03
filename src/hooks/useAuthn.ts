import { useCallback, useMemo, useState } from 'react'

export interface FingerprintVerifyOptions {
  challenge?: BufferSource
  rpId?: string
  timeout?: number
  allowCredentials?: PublicKeyCredentialDescriptor[]
  userVerification?: UserVerificationRequirement
}

export interface UseAuthn {
  isSupported: boolean
  isBusy: boolean
  error: string | null
  credential: PublicKeyCredential | null
  authenticate: (options?: FingerprintVerifyOptions) => Promise<PublicKeyCredential | null>
  reset: () => void
}

function toChallenge(value?: BufferSource): BufferSource {
  if (value) {
    return value
  }
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return bytes
}

async function enrollFingerprint(): Promise<boolean> {
  try {
    const creationOptions: PublicKeyCredentialCreationOptions = {
      challenge: toChallenge(),
      rp: { name: 'PrimeOak Solutions' },
      user: {
        id: new Uint8Array([1]),
        name: 'employee',
        displayName: 'Employee',
      },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
      timeout: 60000,
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'required',
      },
    }
    const credential = (await navigator.credentials.create({
      publicKey: creationOptions,
    })) as PublicKeyCredential | null
    return credential !== null
  } catch {
    return false
  }
}

async function requestVerification(
  options: PublicKeyCredentialRequestOptions,
): Promise<PublicKeyCredential | null> {
  try {
    return (await navigator.credentials.get({
      publicKey: options,
    })) as PublicKeyCredential | null
  } catch {
    return null
  }
}

export function useAuthn(): UseAuthn {
  const isSupported = useMemo(
    () =>
      typeof window !== 'undefined' &&
      'PublicKeyCredential' in window &&
      window.isSecureContext,
    [],
  )

  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [credential, setCredential] = useState<PublicKeyCredential | null>(null)

  const authenticate = useCallback(
    async (options: FingerprintVerifyOptions = {}): Promise<PublicKeyCredential | null> => {
      if (!isSupported) {
        setError('Fingerprint authentication is not supported in this browser')
        return null
      }
      setIsBusy(true)
      setError(null)
      try {
        const requestOptions: PublicKeyCredentialRequestOptions = {
          challenge: toChallenge(options.challenge),
          rpId: options.rpId ?? window.location.hostname,
          timeout: options.timeout ?? 60000,
          userVerification: options.userVerification ?? 'required',
          ...(options.allowCredentials ? { allowCredentials: options.allowCredentials } : {}),
        }
        let result = await requestVerification(requestOptions)
        if (!result) {
          await enrollFingerprint()
          result = await requestVerification(requestOptions)
        }
        setCredential(result)
        if (!result) {
          setError('Fingerprint verification was cancelled or failed')
        }
        return result
      } catch (cause) {
        const message =
          cause instanceof Error ? cause.message : 'Fingerprint authentication failed'
        setError(message)
        return null
      } finally {
        setIsBusy(false)
      }
    },
    [isSupported],
  )

  const reset = useCallback(() => {
    setError(null)
    setCredential(null)
  }, [])

  return { isSupported, isBusy, error, credential, authenticate, reset }
}
