import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import Button from './common/Button'
import Input from './common/Input'
import Select from './common/Select'
import Textarea from './common/Textarea'
import type {
  Agent,
  CustomerDraft,
  CustomerIntakeDraft,
  CustomerLedgerEntry,
  CustomerProofType,
  PaymentCadence,
  ProofVerificationStatus,
  Route,
} from '../types/collection'
import { calculateDueDate, getTodayDate } from '../utils/loans'
import { customerSchema } from '../schemas/customerSchema'
import { loanSchema } from '../schemas/loanSchema'
import { useBodyScrollLock } from '../hooks/useBodyScrollLock'

interface CustomerEntryModalSharedProps {
  agents: Agent[]
  routes: Route[]
  defaultAgentId: string
  defaultRouteId: string
  defaultCadence: PaymentCadence
  soloMode: boolean
  onClose: () => void
}

type CustomerEntryModalProps = CustomerEntryModalSharedProps &
  (
    | { layout?: 'modal'; initialCustomer?: never; onSave: (draft: CustomerIntakeDraft) => void }
    | {
        layout: 'page'
        initialCustomer?: CustomerLedgerEntry
        onSave: (draft: CustomerIntakeDraft | CustomerDraft) => void
      }
  )

function CustomerEntryModal(props: Readonly<CustomerEntryModalProps>) {
  const { agents, routes, defaultAgentId, defaultRouteId, defaultCadence, soloMode, onClose } = props
  const layout = props.layout ?? 'modal'
  const existingCustomer = props.layout === 'page' ? props.initialCustomer : undefined
  const editing = Boolean(existingCustomer)
  const dialogRef = useRef<HTMLDialogElement>(null)
  useBodyScrollLock(layout === 'modal')
  const [name, setName] = useState(existingCustomer?.name ?? '')
  const [phone, setPhone] = useState(existingCustomer?.phone ?? '')
  const [shopName, setShopName] = useState(existingCustomer?.shopName ?? '')
  const [address, setAddress] = useState(existingCustomer?.address ?? '')
  const [routeId, setRouteId] = useState(
    () =>
      existingCustomer?.routeId ??
      (routes.some((route) => route.id === defaultRouteId) ? defaultRouteId : (routes[0]?.id ?? '')),
  )
  const [agentId, setAgentId] = useState(
    existingCustomer?.agentId || defaultAgentId || agents.find((agent) => agent.active)?.id || '',
  )
  const [principal, setPrincipal] = useState('')
  const [cadence, setCadence] = useState<PaymentCadence>(defaultCadence)
  const [installmentLimit, setInstallmentLimit] = useState('')
  const [durationDays, setDurationDays] = useState('')
  const [startDate, setStartDate] = useState(getTodayDate)
  const [notes, setNotes] = useState(existingCustomer?.notes ?? '')
  const [proofType, setProofType] = useState<CustomerProofType>(existingCustomer?.proof.type ?? 'Aadhaar')
  const [proofNumber, setProofNumber] = useState(existingCustomer?.proof.number ?? '')
  const [proofVerificationStatus, setProofVerificationStatus] = useState<ProofVerificationStatus>(
    existingCustomer?.proof.verificationStatus ?? 'Pending',
  )
  const [alternateName, setAlternateName] = useState(existingCustomer?.alternateContact.name ?? '')
  const [alternatePhone, setAlternatePhone] = useState(existingCustomer?.alternateContact.phone ?? '')
  const [alternateAddress, setAlternateAddress] = useState(existingCustomer?.alternateContact.address ?? '')
  const [alternateRelation, setAlternateRelation] = useState(existingCustomer?.alternateContact.relation ?? '')
  const [alternateNotes, setAlternateNotes] = useState(existingCustomer?.alternateContact.notes ?? '')
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})

  useEffect(() => {
    if (layout === 'page') return
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [layout])

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const customerResult = customerSchema.safeParse({
      shopName,
      name,
      phone,
      address,
      routeId,
      proofType,
      proofNumber,
      alternateName,
      alternatePhone,
      alternateAddress,
    })
    if (!customerResult.success) {
      const fieldErrors = customerResult.error.flatten().fieldErrors
      setErrors({
        shopName: fieldErrors.shopName?.[0],
        name: fieldErrors.name?.[0],
        phone: fieldErrors.phone?.[0],
        address: fieldErrors.address?.[0],
        routeId: fieldErrors.routeId?.[0],
        proofNumber: fieldErrors.proofNumber?.[0],
        alternateName: fieldErrors.alternateName?.[0],
        alternatePhone: fieldErrors.alternatePhone?.[0],
        alternateAddress: fieldErrors.alternateAddress?.[0],
      })
      return
    }

    const customerDraft: CustomerDraft = {
      name: customerResult.data.name,
      phone: customerResult.data.phone,
      shopName: customerResult.data.shopName,
      address: customerResult.data.address,
      routeId: customerResult.data.routeId,
      agentId,
      notes: notes.trim(),
      proof: {
        type: proofType,
        number: customerResult.data.proofNumber,
        verificationStatus: proofVerificationStatus,
      },
      alternateContact: {
        name: customerResult.data.alternateName,
        phone: customerResult.data.alternatePhone,
        address: customerResult.data.alternateAddress,
        relation: alternateRelation.trim(),
        notes: alternateNotes.trim(),
      },
    }

    if (props.layout === 'page' && existingCustomer) {
      setErrors({})
      props.onSave(customerDraft)
      return
    }

    const loanPrincipal = Number(principal)
    const duration = Number(durationDays)
    const limit = installmentLimit ? Number(installmentLimit) : undefined
    if (!Number.isFinite(loanPrincipal) || loanPrincipal <= 0 || !Number.isInteger(duration) || duration <= 0) {
      setErrors((current) => ({
        ...current,
        principal:
          !Number.isFinite(loanPrincipal) || loanPrincipal <= 0 ? 'Loan principal must be greater than 0' : undefined,
        durationDays: !Number.isInteger(duration) || duration <= 0 ? 'Duration must be greater than 0' : undefined,
      }))
      return
    }
    if (cadence === 'Daily' && (!limit || limit <= 0)) {
      setErrors((current) => ({ ...current, installmentLimit: 'Daily installment limit is required' }))
      return
    }

    const loanResult = loanSchema.safeParse({
      principal,
      cadence,
      installmentLimit: installmentLimit || undefined,
      durationDays,
      startDate,
    })
    if (!loanResult.success) {
      const loanErrors = loanResult.error.flatten().fieldErrors
      setErrors((current) => ({
        ...current,
        principal: loanErrors.principal?.[0],
        cadence: loanErrors.cadence?.[0],
        installmentLimit: loanErrors.installmentLimit?.[0],
        durationDays: loanErrors.durationDays?.[0],
        startDate: loanErrors.startDate?.[0],
      }))
      return
    }

    setErrors({})
    props.onSave({
      customer: customerDraft,
      loan: {
        principal: loanResult.data.principal,
        cadence: loanResult.data.cadence,
        installmentLimit: loanResult.data.cadence === 'Flexible' ? undefined : Number(loanResult.data.installmentLimit),
        durationDays: loanResult.data.durationDays,
        startDate: loanResult.data.startDate,
      },
    })
  }

  function calculateDuration() {
    const amount = Number(principal)
    const installment = Number(installmentLimit)
    if (amount > 0 && installment > 0) setDurationDays(String(Math.ceil(amount / installment)))
  }

  const calculatedDueDate = calculateDueDate(startDate, Number(durationDays))

  const formContents = (
    <section
      className={`entry-sheet ${layout === 'page' ? 'customer-entry-page-sheet' : ''}`}
      aria-labelledby="new-customer-title"
    >
      <div className="sheet-heading">
        <div>
          <p className="eyebrow">CUSTOMER DIRECTORY</p>
          {layout === 'page' ? (
            <h1 id="new-customer-title">{editing ? 'Edit customer' : 'Add a customer'}</h1>
          ) : (
            <h2 id="new-customer-title">{editing ? 'Edit customer' : 'Add a customer'}</h2>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="icon-button"
          onClick={onClose}
          aria-label={editing ? 'Close edit customer form' : 'Close new customer form'}
        >
          <X className="w-4 h-4" />
        </Button>
      </div>
      <form className="entry-form" onSubmit={submit} noValidate>
        <Input
          label="Full name"
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={errors.name}
          required
        />
        <Input
          label="Phone number"
          type="tel"
          autoComplete="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          error={errors.phone}
          required
        />
        <Input
          label="Shop / business name"
          value={shopName}
          onChange={(event) => setShopName(event.target.value)}
          error={errors.shopName}
          placeholder="Optional shop or trading name"
        />
        <Textarea
          label="Customer / shop address"
          rows={2}
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          error={errors.address}
          placeholder="Street, area, landmark"
        />
        <Select
          label="Route / area"
          value={routeId}
          onChange={(event) => {
            setRouteId(event.target.value)
            const route = routes.find((item) => item.id === event.target.value)
            if (!soloMode && route?.agentId) setAgentId(route.agentId)
          }}
          options={routes.map((route) => ({ value: route.id, label: route.name }))}
          error={errors.routeId}
        />
        <Select
          label="Assigned agent"
          value={agentId}
          onChange={(event) => setAgentId(event.target.value)}
          options={agents.filter((agent) => agent.active).map((agent) => ({ value: agent.id, label: agent.name }))}
          disabled={soloMode && agents.length === 1}
          helperText={soloMode ? 'Prefilled with the active solo collector.' : undefined}
        />
        {!editing && (
          <fieldset className="entry-subsection loan-plan-fields">
            <legend>Initial loan plan</legend>
            <Input
              label="Loan principal"
              type="number"
              min="1"
              step="1"
              prefix="₹"
              value={principal}
              onChange={(event) => setPrincipal(event.target.value)}
              error={errors.principal}
              required
            />
            <Select
              label="Payment cadence"
              value={cadence}
              onChange={(event) => setCadence(event.target.value as PaymentCadence)}
              options={[
                { value: 'Daily', label: 'Daily' },
                { value: 'Weekly', label: 'Weekly' },
                { value: 'Monthly', label: 'Monthly' },
                { value: 'Flexible', label: 'Flexible / whenever possible' },
              ]}
              error={errors.cadence}
            />
            {cadence !== 'Flexible' && (
              <Input
                label={
                  cadence === 'Daily'
                    ? 'Default daily installment limit (required)'
                    : 'Suggested installment (optional)'
                }
                type="number"
                min="1"
                step="1"
                prefix="₹"
                value={installmentLimit}
                onChange={(event) => setInstallmentLimit(event.target.value)}
                error={errors.installmentLimit}
                required={cadence === 'Daily'}
                helperText={
                  cadence === 'Daily'
                    ? 'Each daily collection must stay within the remaining balance.'
                    : 'Leave blank when the amount varies.'
                }
              />
            )}
            <div className="entry-split-fields">
              <Input
                label="Duration (days)"
                type="number"
                min="1"
                step="1"
                value={durationDays}
                onChange={(event) => setDurationDays(event.target.value)}
                error={errors.durationDays}
                required
              />
              <Input
                label="Start / disbursement date"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                error={errors.startDate}
                required
              />
            </div>
            <div className="due-date-preview">
              <span>Calculated due date</span>
              <strong>{calculatedDueDate || 'Enter a start date and duration'}</strong>
            </div>
            {cadence !== 'Flexible' && installmentLimit && (
              <Button type="button" variant="outline" size="sm" onClick={calculateDuration}>
                Calculate days from installment
              </Button>
            )}
          </fieldset>
        )}
        <Textarea
          className="customer-notes-field"
          label="Notes (optional)"
          rows={3}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Payment preferences or account notes"
        />
        <fieldset className="entry-subsection">
          <legend>Customer ID proof</legend>
          <div className="entry-split-fields">
            <Select
              label="Proof type"
              value={proofType}
              onChange={(event) => setProofType(event.target.value as CustomerProofType)}
              options={[
                { value: 'Aadhaar', label: 'Aadhaar' },
                { value: 'Voter ID', label: 'Voter ID' },
                { value: 'PAN', label: 'PAN' },
              ]}
            />
            <Select
              label="Verification"
              value={proofVerificationStatus}
              onChange={(event) => setProofVerificationStatus(event.target.value as ProofVerificationStatus)}
              options={[
                { value: 'Pending', label: 'Pending' },
                { value: 'Verified', label: 'Verified' },
                { value: 'Rejected', label: 'Rejected' },
              ]}
            />
          </div>
          <Input
            label="Proof number"
            value={proofNumber}
            onChange={(event) => setProofNumber(event.target.value)}
            error={errors.proofNumber}
            placeholder="DEMO-000-AAD"
            helperText="Use a test placeholder only; avoid entering real ID numbers."
          />
        </fieldset>
        <fieldset className="entry-subsection">
          <legend>Alternate contact</legend>
          <div className="entry-split-fields">
            <Input
              label="Contact name"
              value={alternateName}
              onChange={(event) => setAlternateName(event.target.value)}
              error={errors.alternateName}
              placeholder="Optional backup contact"
            />
            <Input
              label="Contact phone"
              type="tel"
              value={alternatePhone}
              onChange={(event) => setAlternatePhone(event.target.value)}
              error={errors.alternatePhone}
              placeholder="Phone number"
            />
          </div>
          <div className="entry-split-fields">
            <Input
              label="Relation"
              value={alternateRelation}
              onChange={(event) => setAlternateRelation(event.target.value)}
              placeholder="For example, spouse"
            />
            <Textarea
              label="Contact address"
              rows={2}
              value={alternateAddress}
              onChange={(event) => setAlternateAddress(event.target.value)}
              error={errors.alternateAddress}
              placeholder="Alternate contact address"
            />
          </div>
          <Textarea
            label="Contact notes (optional)"
            rows={2}
            value={alternateNotes}
            onChange={(event) => setAlternateNotes(event.target.value)}
            placeholder="Best time or instructions to reach them"
          />
        </fieldset>
        <div className="entry-actions">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="lg">
            {editing ? 'Save changes' : 'Add customer'}
          </Button>
        </div>
      </form>
    </section>
  )

  if (layout === 'page') {
    return (
      <section className="mvp-view profile-view customer-entry-page">
        <Link className="back-link" to={existingCustomer ? `/customers/${existingCustomer.id}` : '/customers'}>
          ← Back to customers
        </Link>
        {formContents}
      </section>
    )
  }

  return (
    <dialog
      ref={dialogRef}
      className="entry-dialog"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <button
        type="button"
        className="dialog-backdrop-button"
        tabIndex={-1}
        aria-label={editing ? 'Close edit customer form' : 'Close new customer form'}
        onClick={onClose}
      />
      {formContents}
    </dialog>
  )
}

export default CustomerEntryModal
