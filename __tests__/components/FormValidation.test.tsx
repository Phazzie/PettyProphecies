import "@testing-library/jest-dom"
import { fireEvent, render, screen } from "@testing-library/react"
import { useFormValidation } from "@/src/hooks/useFormValidation"
import { validatePassword, validateSpreadSelection } from "@/src/utils/validation"

function Form() {
  const { values, errors, handleChange, isValid } = useFormValidation(
    { password: "", confirmPassword: "", spread: "" },
    {
      password: validatePassword,
      confirmPassword: (value, fields) => value === fields.password,
      spread: validateSpreadSelection,
    },
  )
  return (
    <form>
      {Object.keys(values).map(name => (
        <input key={name} name={name} aria-label={name} value={values[name]} onChange={handleChange} />
      ))}
      <span role="alert">{errors.confirmPassword}</span>
      <button disabled={!isValid}>Submit</button>
    </form>
  )
}

test("enables submission before the first submit and rechecks confirmation on a password change", () => {
  render(<Form />)
  const set = (field: string, value: string) =>
    fireEvent.change(screen.getByLabelText(field), { target: { value } })
  const submit = screen.getByRole("button")
  expect(submit).toBeDisabled()
  set("password", "Example!321Aa")
  expect(screen.getByRole("alert")).toBeEmptyDOMElement()
  set("confirmPassword", "Example!321Aa")
  set("spread", "A real choice")
  expect(submit).toBeEnabled()
  set("password", "Different!432Bb")
  expect(submit).toBeDisabled()
  expect(screen.getByRole("alert")).not.toBeEmptyDOMElement()
  set("confirmPassword", "Different!432Bb")
  expect(submit).toBeEnabled()
  set("spread", "  ")
  expect(submit).toBeDisabled()
})
