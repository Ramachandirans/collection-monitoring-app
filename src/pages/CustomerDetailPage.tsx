import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Button from '../components/common/Button'
import LoanEntryModal from '../components/LoanEntryModal'
import PaymentModal from '../components/PaymentModal'
import { useCollectionState } from '../features/collections/CollectionContext'
import type { LoanDraft, LoanLedgerEntry } from '../types/collection'
import { formatCurrency } from '../utils/format'

function LoanCard({ loan, onCollect }: Readonly<{ loan: LoanLedgerEntry; onCollect?: () => void }>) {
  const { collections } = useCollectionState()
  const history = collections
    .filter((record) => record.loanId === loan.id && record.state === 'active')
    .toSorted((left, right) => right.collectedAt.localeCompare(left.collectedAt))
  return (
    <article className="loan-card">
      <div className="loan-card-head">
        <div>
          <span>
            {loan.cadence} · {loan.durationDays} days
          </span>
          <strong className="numeric">{formatCurrency(loan.principal)} principal</strong>
        </div>
        <span className="loan-status">{loan.status}</span>
      </div>
      <div className="loan-card-metrics">
        <div>
          <span>Remaining</span>
          <strong className="numeric">{formatCurrency(loan.balance)}</strong>
        </div>
        <div>
          <span>Collected</span>
          <strong className="numeric">{formatCurrency(loan.collected)}</strong>
        </div>
        <div>
          <span>Due date</span>
          <strong>{loan.dueDate}</strong>
        </div>
      </div>
      {history.length > 0 && (
        <div className="loan-history">
          {history.map((record) => (
            <div key={record.id}>
              <span>
                {new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(
                  new Date(record.collectedAt),
                )}{' '}
                · {record.mode}
              </span>
              <strong className="numeric">{formatCurrency(record.amount)}</strong>
            </div>
          ))}
        </div>
      )}
      {onCollect && loan.balance > 0 && (
        <Button fullWidth onClick={onCollect}>
          Collect
        </Button>
      )}
    </article>
  )
}

export default function CustomerDetailPage() {
  const { customerId } = useParams()
  const navigate = useNavigate()
  const { customers, routes, addLoan, saveCollection } = useCollectionState()
  const [showLoan, setShowLoan] = useState(false)
  const [collectingLoan, setCollectingLoan] = useState<LoanLedgerEntry | null>(null)
  const customer = customers.find((item) => item.id === customerId)

  if (!customer)
    return (
      <section className="mvp-view">
        <Link to="/customers">← Back to customers</Link>
        <div className="empty-state">
          <strong>Customer not found</strong>
        </div>
      </section>
    )

  function collectLoan(loan: LoanLedgerEntry) {
    setCollectingLoan(loan)
  }

  function saveLoan(draft: LoanDraft) {
    addLoan(customer.id, draft)
    setShowLoan(false)
  }

  return (
    <section className="mvp-view profile-view">
      <Link className="back-link" to="/customers">
        ← Back to customers
      </Link>
      <div className="mvp-heading mvp-heading-actions">
        <div>
          <p className="eyebrow">CUSTOMER PROFILE</p>
          <h1>{customer.shopName || customer.name}</h1>
        </div>
        <div className="customer-detail-actions">
          <Button variant="outline" onClick={() => navigate(`/customers/${customer.id}/edit`)}>
            Edit Customer
          </Button>
          <Button onClick={() => setShowLoan(true)}>
            <Plus size={16} aria-hidden="true" /> Add New Loan
          </Button>
        </div>
      </div>
      <div className="customer-profile-details">
        <div>
          <span>Customer</span>
          <strong>{customer.name}</strong>
        </div>
        <div>
          <span>Phone</span>
          <strong>
            <a href={`tel:${customer.phone.replace(/\s/g, '')}`}>{customer.phone}</a>
          </strong>
        </div>
        <div>
          <span>Shop address</span>
          <strong>{customer.address || 'Not provided'}</strong>
        </div>
        <div>
          <span>ID proof</span>
          <strong>
            {customer.proof.type}: {customer.proof.number || 'Not provided'} · {customer.proof.verificationStatus}
          </strong>
        </div>
        <div>
          <span>Backup contact</span>
          <strong>
            {customer.alternateContact.name || 'Not provided'} · {customer.alternateContact.relation || 'No relation'}
          </strong>
        </div>
        <div>
          <span>Backup phone</span>
          <strong>
            {customer.alternateContact.phone ? (
              <a href={`tel:${customer.alternateContact.phone.replace(/\s/g, '')}`}>
                {customer.alternateContact.phone}
              </a>
            ) : (
              'Not provided'
            )}
          </strong>
        </div>
      </div>
      <section className="loan-section">
        <div className="section-title">
          <h2>Current / Pending Loans</h2>
        </div>
        {customer.loans
          .filter((loan) => loan.status === 'Active')
          .map((loan) => (
            <LoanCard key={loan.id} loan={loan} onCollect={() => collectLoan(loan)} />
          ))}
        {!customer.loans.some((loan) => loan.status === 'Active') && (
          <div className="empty-state">
            <strong>No active loans</strong>
          </div>
        )}
      </section>
      <section className="loan-section">
        <div className="section-title">
          <h2>Previous / Closed Loans</h2>
        </div>
        {customer.loans
          .filter((loan) => loan.status === 'Closed')
          .map((loan) => (
            <LoanCard key={loan.id} loan={loan} />
          ))}
        {!customer.loans.some((loan) => loan.status === 'Closed') && (
          <div className="empty-state">
            <strong>No closed loans</strong>
          </div>
        )}
      </section>
      {showLoan && (
        <LoanEntryModal
          customer={customer}
          defaultCadence="Weekly"
          onClose={() => setShowLoan(false)}
          onSave={saveLoan}
        />
      )}
      {collectingLoan && (
        <PaymentModal
          customer={customer}
          loan={collectingLoan}
          routeName={routes.find((route) => route.id === customer.routeId)?.name ?? ''}
          initialAmount={collectingLoan.balance}
          formatAmount={formatCurrency}
          onClose={() => setCollectingLoan(null)}
          onSave={({ amount, mode, note }) => {
            saveCollection(collectingLoan.id, amount, mode, note)
            setCollectingLoan(null)
          }}
        />
      )}
    </section>
  )
}
