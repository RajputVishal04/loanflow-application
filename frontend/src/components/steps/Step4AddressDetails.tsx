import { useEffect, useRef, useState } from 'react'
import { Loader2, MapPin, Search } from 'lucide-react'
import { useFormContext } from 'react-hook-form'

import {
  INDIAN_STATES_AND_UTS,
  RESIDENCE_TYPE_OPTIONS,
} from '../../constants/loanOptions'
import { autocompleteAddressApi, type AddressSuggestion } from '../../lib/api'
import type { LoanApplicationFormValues } from '../../schemas/loanSchema'
import { FormField } from '../ui/FormField'
import { SelectInput } from '../ui/SelectInput'
import { TextInput } from '../ui/TextInput'

function normalizeStateName(rawState: string): string {
  const exact = INDIAN_STATES_AND_UTS.find(
    (s) => s.toLowerCase() === rawState.trim().toLowerCase(),
  )
  if (exact) return exact
  if (rawState.trim().toLowerCase() === 'delhi') return 'Delhi (NCT)'
  return rawState
}

export function Step4AddressDetails() {
  const {
    register,
    setValue,
    formState: { errors },
  } = useFormContext<LoanApplicationFormValues>()

  const [searchQuery, setSearchQuery] = useState('')
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const dropdownRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    const trimmed = searchQuery.trim()
    if (trimmed.length < 2) {
      setSuggestions([])
      setIsSearching(false)
      setSearchError(null)
      return
    }

    let cancelled = false
    const timer = window.setTimeout(async () => {
      setIsSearching(true)
      setSearchError(null)
      try {
        const res = await autocompleteAddressApi(trimmed)
        if (!cancelled) {
          setSuggestions(res.suggestions)
          setIsOpen(true)
        }
      } catch (err) {
        if (!cancelled) {
          setSuggestions([])
          setSearchError(
            err instanceof Error ? err.message : 'Address lookup failed.',
          )
        }
      } finally {
        if (!cancelled) setIsSearching(false)
      }
    }, 300)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [searchQuery])

  const handleSelectSuggestion = (item: AddressSuggestion) => {
    setValue('addressLine1', item.street, {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    })
    setValue('city', item.city, {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    })
    setValue('state', normalizeStateName(item.state), {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    })
    setValue('pincode', item.pincode, {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    })
    setSearchQuery(item.label)
    setSuggestions([])
    setIsOpen(false)
  }

  return (
    <div className="space-y-5">
      {/* Address Autocomplete Search */}
      <div ref={dropdownRef} className="relative rounded-2xl border border-blue-200/70 bg-blue-50/40 p-4">
        <label
          htmlFor="addressAutocomplete"
          className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-blue-800"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          Quick Address Autocomplete
        </label>
        <p className="mt-0.5 text-xs text-slate-600">
          Search by street, city, state, or PIN code (e.g. &ldquo;Bengaluru&rdquo;, &ldquo;Powai&rdquo;, &ldquo;380054&rdquo;) to auto-fill below.
        </p>

        <div className="relative mt-2.5">
          <TextInput
            id="addressAutocomplete"
            type="text"
            autoComplete="off"
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value)
              if (event.target.value.trim().length >= 2) setIsOpen(true)
            }}
            onFocus={() => {
              if (suggestions.length > 0) setIsOpen(true)
            }}
            placeholder="Type city, area, or PIN code…"
            leadingAddon={<MapPin className="h-4 w-4 text-blue-600" aria-hidden="true" />}
            trailingAddon={
              isSearching ? (
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" aria-hidden="true" />
              ) : undefined
            }
          />

          {isOpen && (suggestions.length > 0 || (searchQuery.trim().length >= 2 && !isSearching)) && (
            <div
              role="listbox"
              aria-label="Address suggestions"
              className="absolute right-0 left-0 z-30 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg"
            >
              {suggestions.length > 0 ? (
                suggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    onClick={() => handleSelectSuggestion(item)}
                    className="flex w-full cursor-pointer items-start gap-2.5 border-b border-slate-100 px-3.5 py-2.5 text-left text-xs transition-colors last:border-b-0 hover:bg-blue-50"
                  >
                    <MapPin
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{item.street}</p>
                      <p className="text-slate-500">
                        {item.city}, {item.state} — {item.pincode}
                      </p>
                    </div>
                  </button>
                ))
              ) : (
                <p className="px-4 py-3 text-xs text-slate-500">
                  No matching addresses found for &ldquo;{searchQuery.trim()}&rdquo;. You can enter it manually below.
                </p>
              )}
            </div>
          )}
        </div>

        {searchError && (
          <p className="mt-2 text-xs font-medium text-rose-600">{searchError}</p>
        )}
      </div>

      <FormField
        id="addressLine1"
        label="Address line 1"
        required
        error={errors.addressLine1?.message}
        hint="Flat / House number, building name, and street."
      >
        <TextInput
          id="addressLine1"
          type="text"
          autoComplete="address-line1"
          placeholder="Flat 402, Meridian Heights, MG Road"
          hasError={Boolean(errors.addressLine1)}
          {...register('addressLine1')}
        />
      </FormField>

      <FormField
        id="addressLine2"
        label="Address line 2"
        optionalLabel="Optional"
        error={errors.addressLine2?.message}
        hint="Landmark, sector, or locality."
      >
        <TextInput
          id="addressLine2"
          type="text"
          autoComplete="address-line2"
          placeholder="Near Indiranagar Metro Station"
          hasError={Boolean(errors.addressLine2)}
          {...register('addressLine2')}
        />
      </FormField>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="city"
          label="City / Town"
          required
          error={errors.city?.message}
        >
          <TextInput
            id="city"
            type="text"
            autoComplete="address-level2"
            placeholder="Bengaluru"
            hasError={Boolean(errors.city)}
            {...register('city')}
          />
        </FormField>

        <FormField
          id="state"
          label="State / Union Territory"
          required
          error={errors.state?.message}
        >
          <SelectInput
            id="state"
            autoComplete="address-level1"
            hasError={Boolean(errors.state)}
            {...register('state')}
          >
            <option value="">Select state or UT</option>
            {INDIAN_STATES_AND_UTS.map((stateName) => (
              <option key={stateName} value={stateName}>
                {stateName}
              </option>
            ))}
          </SelectInput>
        </FormField>

        <FormField
          id="pincode"
          label="PIN code"
          required
          error={errors.pincode?.message}
          hint="6-digit Indian postal index number."
        >
          <TextInput
            id="pincode"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            monospace
            maxLength={6}
            placeholder="560038"
            hasError={Boolean(errors.pincode)}
            {...register('pincode')}
          />
        </FormField>

        <FormField
          id="residenceType"
          label="Residence type"
          required
          error={errors.residenceType?.message}
        >
          <SelectInput
            id="residenceType"
            hasError={Boolean(errors.residenceType)}
            {...register('residenceType')}
          >
            {RESIDENCE_TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectInput>
        </FormField>
      </div>
    </div>
  )
}
