// uni-app provides detail.value, while native H5 input and blur events expose target.value.
export function inputValue(event: Event): string {
  const detail = (event as CustomEvent<{ value?: string }>).detail
  return detail?.value ?? (event.target as HTMLInputElement | null)?.value ?? ''
}
