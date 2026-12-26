import { useNavigate, useParams } from 'react-router-dom'
import CustomerEntryModal from '../components/CustomerEntryModal'
import { mockAgents } from '../data/mockCollections'
import { useCollectionState } from '../features/collections/CollectionContext'
import type { Agent, CustomerDraft, CustomerIntakeDraft } from '../types/collection'

export default function CustomerEntryPage() {
  const { customerId } = useParams()
  const navigate = useNavigate()
  const { routes, customers, addCustomer, updateCustomer } = useCollectionState()
  const customer = customerId ? customers.find((item) => item.id === customerId) : undefined

  if (customerId && !customer) {
    return (
      <section className="mvp-view">
        <div className="empty-state">
          <strong>Customer not found</strong>
        </div>
      </section>
    )
  }

  const agent: Agent = mockAgents.find((item) => item.id === customer?.agentId) ?? mockAgents[0]
  const ownerId = customer?.agentId ?? agent.id

  function save(draft: CustomerIntakeDraft | CustomerDraft) {
    if ('customer' in draft) {
      if (customer) throw new Error('Editing a customer cannot create a new loan.')
      addCustomer(draft)
      navigate('/customers')
      return
    }
    if (!customer) throw new Error('Creating a customer requires an initial loan plan.')
    updateCustomer(customer.id, draft)
    navigate(`/customers/${customer.id}`)
  }

  return (
    <CustomerEntryModal
      key={customer?.id ?? 'new'}
      layout="page"
      initialCustomer={customer}
      agents={[agent]}
      routes={routes}
      defaultAgentId={ownerId}
      defaultRouteId={customer?.routeId ?? routes[0]?.id ?? ''}
      defaultCadence="Weekly"
      soloMode
      onClose={() => navigate(customer ? `/customers/${customer.id}` : '/customers')}
      onSave={save}
    />
  )
}
