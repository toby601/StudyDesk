import visits from '../../examples/vault/page-visits.json'
import dashboard from '../../examples/vault/study-dashboard-plus.json'

export const extensionCatalog = [dashboard, { ...visits, permissions: [] }]
