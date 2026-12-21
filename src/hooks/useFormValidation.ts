import { useState, type ChangeEvent } from "react"
import { getPassiveAggressiveMessage } from "../utils/validation"

type Values = Record<string, string>
type ValidationRules = Record<string, (value: string, fields: Readonly<Values>) => boolean>

/** Recompute cross-field checks from the same render. Only touched fields show errors. */
export function useFormValidation(initialState: Values, rules: ValidationRules) {
  const [values, setValues] = useState(initialState)
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const errors: Values = {}
  let isValid = true

  for (const [name, rule] of Object.entries(rules)) {
    const valid = rule(values[name], values)
    if (!valid) isValid = false
    if (touched[name]) errors[name] = getPassiveAggressiveMessage(name, valid)
  }

  function handleChange(event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    const { name, value } = event.target
    setValues(previous => ({ ...previous, [name]: value }))
    setTouched(previous => ({ ...previous, [name]: true }))
  }

  function validateForm() {
    setTouched(Object.fromEntries(Object.keys(rules).map(name => [name, true])))
    return isValid
  }

  return { values, errors, isValid, handleChange, validateForm }
}
