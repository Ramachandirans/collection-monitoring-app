import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import Button from '../components/common/Button'
import Input from '../components/common/Input'
import Pagination, { ITEMS_PER_PAGE } from '../components/common/Pagination'
import Select from '../components/common/Select'
import { useCollectionState } from '../features/collections/CollectionContext'
import type { LoanStatusFilter } from '../types/collection'
import { formatCurrency } from '../utils/format'

export default function CustomersPage() {
  const navigate = useNavigate()
  const { routes, customers } = useCollectionState()
  const [search, setSearch] = useState('')
  const [routeId, setRouteId] = useState('all')
  const [loanStatus, setLoanStatus] = useState<LoanStatusFilter>('All')
  const [page, setPage] = useState(1)

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase()
    return customers.filter((customer) => {
      const routeMatches = routeId === 'all' || customer.routeId === routeId
      const loanMatches = loanStatus === 'All' || customer.loans.some((loan) => loan.status === loanStatus)
      const searchMatches =
        !query || `${customer.name} ${customer.shopName} ${customer.phone}`.toLowerCase().includes(query)
      return routeMatches && loanMatches && searchMatches
    })
  }, [customers, loanStatus, routeId, search])

  const pageCount = Math.max(1, Math.ceil(visible.length / ITEMS_PER_PAGE))
  const currentPage = Math.min(page, pageCount)
  const paged = visible.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE)

  return (
    <section className="mvp-view">
      <div className="mvp-heading mvp-heading-actions">
        <div>
          <p className="eyebrow">CUSTOMER DIRECTORY</p>
          <h1>Customers & Loans</h1>
        </div>
        <Button onClick={() => navigate('/customers/new')}>
          <Plus size={16} aria-hidden="true" /> Add Customer
        </Button>
      </div>
      <div className="customer-filters">
        <Select
          label="Route"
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
        <Select
          label="Loan Status"
          value={loanStatus}
          onChange={(event) => {
            setLoanStatus(event.target.value as LoanStatusFilter)
            setPage(1)
          }}
          options={[
            { value: 'All', label: 'All' },
            { value: 'Active', label: 'Pending / Active' },
            { value: 'Closed', label: 'Closed' },
          ]}
        />
        <Input
          label="Search"
          type="search"
          placeholder="Shop, name or phone"
          value={search}
          clearable
          onClear={() => setSearch('')}
          onChange={(event) => {
            setSearch(event.target.value)
            setPage(1)
          }}
        />
      </div>
      <div className="customer-table">
        {paged.map((customer) => (
          <button
            type="button"
            className="customer-row"
            key={customer.id}
            onClick={() => navigate(`/customers/${customer.id}`)}
          >
            <span className="customer-avatar">
              {customer.name
                .split(/\s+/)
                .map((part) => part[0])
                .join('')
                .slice(0, 2)}
            </span>
            <span className="customer-row-main">
              <strong>{customer.shopName || customer.name}</strong>
              <small>
                {customer.name} · {customer.phone}
              </small>
            </span>
            <span className="customer-row-balance">
              <small>Balance</small>
              <strong className="numeric">{formatCurrency(customer.balance)}</strong>
            </span>
            <span>›</span>
          </button>
        ))}
        {paged.length === 0 && (
          <div className="empty-state">
            <strong>No customers found</strong>
          </div>
        )}
      </div>
      <Pagination totalItems={visible.length} page={currentPage} onPageChange={setPage} label="Customers" />
    </section>
  )
}
