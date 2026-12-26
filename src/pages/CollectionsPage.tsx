import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../components/common/Button'
import Input from '../components/common/Input'
import Pagination, { ITEMS_PER_PAGE } from '../components/common/Pagination'
import PaymentModal from '../components/PaymentModal'
import Select from '../components/common/Select'
import { useCollectionState } from '../features/collections/CollectionContext'
import { formatCurrency, formatDate } from '../utils/format'

export default function CollectionsPage() {
  const { routes, customers, loans, collections, saveCollection } = useCollectionState()
  const [routeId, setRouteId] = useState('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<{ customerId: string; loanId: string } | null>(null)
  const navigate = useNavigate()

  const localToday = new Date().toLocaleDateString('en-CA')
  const todaysRecords = collections.filter(
    (record) => record.state === 'active' && record.collectedAt.slice(0, 10) === localToday,
  )
  const cash = todaysRecords.filter((record) => record.mode === 'Cash').reduce((sum, record) => sum + record.amount, 0)
  const upi = todaysRecords.filter((record) => record.mode === 'UPI').reduce((sum, record) => sum + record.amount, 0)

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase()
    return customers.filter((customer) => {
      const routeMatches = routeId === 'all' || customer.routeId === routeId
      const searchMatches =
        !query || `${customer.name} ${customer.shopName} ${customer.phone}`.toLowerCase().includes(query)
      return routeMatches && searchMatches
    })
  }, [customers, routeId, search])
  const pageCount = Math.max(1, Math.ceil(visible.length / ITEMS_PER_PAGE))
  const currentPage = Math.min(page, pageCount)
  const pagedCustomers = visible.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE)

  const selectedCustomer = selected ? customers.find((customer) => customer.id === selected.customerId) : undefined
  const selectedLoan = selected ? loans.find((loan) => loan.id === selected.loanId) : undefined

  return (
    <section className="mvp-view">
      <div className="mvp-heading">
        <p className="eyebrow">{formatDate(new Date())}</p>
        <h1>Today's Collection</h1>
      </div>
      <section className="today-summary" aria-label="Today's collection summary">
        <div className="today-total">
          <span>Total Collected</span>
          <strong className="numeric">{formatCurrency(cash + upi)}</strong>
        </div>
        <div>
          <span>Cash</span>
          <strong className="numeric">{formatCurrency(cash)}</strong>
        </div>
        <div>
          <span>UPI</span>
          <strong className="numeric">{formatCurrency(upi)}</strong>
        </div>
      </section>
      <div className="collection-filters">
        <Select
          aria-label="Route filter"
          value={routeId}
          onChange={(event) => {
            setRouteId(event.target.value)
            setPage(1)
          }}
          options={[
            { value: 'all', label: 'All routes' },
            ...routes.map((route) => ({ value: route.id, label: route.name })),
          ]}
        />
        <Input
          aria-label="Search customers"
          type="search"
          placeholder="Shop, customer or phone"
          value={search}
          clearable
          onClear={() => {
            setSearch('')
            setPage(1)
          }}
          onChange={(event) => {
            setSearch(event.target.value)
            setPage(1)
          }}
        />
      </div>
      <div className="customer-list">
        {pagedCustomers.map((customer) => {
          const loan = customer.loans.find((item) => item.status === 'Active' && item.balance > 0)
          return (
            <article className="quick-customer" key={customer.id}>
              <button type="button" className="quick-profile" onClick={() => navigate(`/customers/${customer.id}`)}>
                <span className="customer-avatar">
                  {customer.name
                    .split(/\s+/)
                    .map((part) => part[0])
                    .join('')
                    .slice(0, 2)}
                </span>
                <span>
                  <strong>{customer.shopName || customer.name}</strong>
                  <small>
                    {customer.name} · {customer.phone}
                  </small>
                </span>
              </button>
              <div className="quick-balance">
                <small>Balance</small>
                <strong className="numeric">{formatCurrency(customer.balance)}</strong>
              </div>
              <Button
                size="lg"
                disabled={!loan}
                onClick={() => loan && setSelected({ customerId: customer.id, loanId: loan.id })}
              >
                Collect
              </Button>
            </article>
          )
        })}
        {pagedCustomers.length === 0 && (
          <div className="empty-state">
            <strong>No customers found</strong>
            <span>Try another route or search.</span>
          </div>
        )}
      </div>
      <Pagination totalItems={visible.length} page={currentPage} onPageChange={setPage} label="Customers" />
      {selectedCustomer && selectedLoan && (
        <PaymentModal
          customer={selectedCustomer}
          loan={selectedLoan}
          routeName={routes.find((route) => route.id === selectedCustomer.routeId)?.name ?? ''}
          formatAmount={formatCurrency}
          onClose={() => setSelected(null)}
          onSave={({ amount, mode, note }) => {
            saveCollection(selectedLoan.id, amount, mode, note)
            setSelected(null)
          }}
        />
      )}
    </section>
  )
}
