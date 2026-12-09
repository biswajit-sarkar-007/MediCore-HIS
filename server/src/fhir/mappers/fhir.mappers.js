export function toFhirBundle(resources, baseUrl = '/api/fhir') {
  return {
    resourceType: 'Bundle',
    type: 'searchset',
    total: resources.length,
    entry: resources.map((resource) => ({
      fullUrl: `${baseUrl}/${resource.resourceType}/${resource.id}`,
      resource,
    })),
  };
}

export function toOperationOutcome(severity, code, diagnostics) {
  return {
    resourceType: 'OperationOutcome',
    issue: [
      {
        severity,
        code,
        diagnostics,
      },
    ],
  };
}

export function mapPatientToFhir(p) {
  const genderMap = {
    MALE: 'male',
    FEMALE: 'female',
    OTHER: 'other',
    UNKNOWN: 'unknown',
  };
  return {
    resourceType: 'Patient',
    id: String(p.id),
    identifier: [
      {
        system: 'urn:medicore:patient-code',
        value: p.patientCode,
      },
    ],
    active: !p.isArchived,
    name: [{ use: 'official', text: p.fullName }],
    telecom: [
      { system: 'phone', value: p.phone },
      ...(p.email ? [{ system: 'email', value: p.email }] : []),
    ],
    gender: genderMap[p.gender] || 'unknown',
    birthDate: p.dateOfBirth instanceof Date ? p.dateOfBirth.toISOString().slice(0, 10) : String(p.dateOfBirth).slice(0, 10),
  };
}

export function mapDoctorToFhirPractitioner(d) {
  return {
    resourceType: 'Practitioner',
    id: String(d.id),
    identifier: [
      {
        system: 'urn:medicore:medical-license',
        value: d.licenseNumber,
      },
    ],
    active: d.user?.isActive ?? true,
    name: [{ text: d.user?.fullName || `Doctor #${d.id}` }],
    qualification: [
      {
        code: { text: d.specialization },
      },
    ],
  };
}

export function mapAppointmentToFhir(a) {
  const statusMap = {
    SCHEDULED: 'booked',
    CONFIRMED: 'booked',
    CHECKED_IN: 'arrived',
    IN_PROGRESS: 'arrived',
    COMPLETED: 'fulfilled',
    CANCELLED: 'cancelled',
    NO_SHOW: 'noshow',
  };
  return {
    resourceType: 'Appointment',
    id: String(a.id),
    status: statusMap[a.status] || 'booked',
    description: a.reason || undefined,
    start: a.startsAt instanceof Date ? a.startsAt.toISOString() : a.startsAt,
    end: a.endsAt instanceof Date ? a.endsAt.toISOString() : a.endsAt,
    participant: [
      { actor: { reference: `Patient/${a.patientId}` }, status: 'accepted' },
      { actor: { reference: `Practitioner/${a.doctorId}` }, status: 'accepted' },
    ],
  };
}

export function mapLabOrderToFhirServiceRequest(o) {
  const statusMap = {
    REQUESTED: 'active',
    SAMPLE_COLLECTED: 'active',
    PROCESSING: 'active',
    COMPLETED: 'completed',
    VERIFIED: 'completed',
    CANCELLED: 'revoked',
  };
  return {
    resourceType: 'ServiceRequest',
    id: String(o.id),
    identifier: [{ system: 'urn:medicore:lab-order', value: o.orderCode }],
    status: statusMap[o.status] || 'active',
    intent: 'order',
    priority: o.priority.toLowerCase(),
    code: {
      coding: [
        {
          system: 'urn:medicore:lab-test',
          code: o.labTest?.code,
          display: o.labTest?.name,
        },
      ],
    },
    subject: { reference: `Patient/${o.patientId}` },
    requester: { reference: `Practitioner/${o.doctorId}` },
    authoredOn: o.createdAt instanceof Date ? o.createdAt.toISOString() : o.createdAt,
  };
}

export function mapLabResultToFhirDiagnosticReport(o, latestResult) {
  return {
    resourceType: 'DiagnosticReport',
    id: String(o.id),
    status: o.status === 'VERIFIED' ? 'final' : 'preliminary',
    code: {
      coding: [
        {
          system: 'urn:medicore:lab-test',
          code: o.labTest?.code,
          display: o.labTest?.name,
        },
      ],
    },
    subject: { reference: `Patient/${o.patientId}` },
    issued: latestResult?.createdAt
      ? new Date(latestResult.createdAt).toISOString()
      : undefined,
    conclusion: latestResult
      ? `${latestResult.value} ${latestResult.unit || ''} (${latestResult.flag || 'NORMAL'})`.trim()
      : undefined,
  };
}

export function mapVitalToFhirObservation(v, patientId) {
  return {
    resourceType: 'Observation',
    id: String(v.id),
    status: 'final',
    category: [
      {
        coding: [
          {
            system: 'http://terminology.hl7.org/CodeSystem/observation-category',
            code: 'vital-signs',
          },
        ],
      },
    ],
    code: { text: 'Vital Signs Panel' },
    subject: { reference: `Patient/${patientId}` },
    effectiveDateTime: v.recordedAt instanceof Date ? v.recordedAt.toISOString() : v.recordedAt,
    component: [
      ...(v.temperatureC !== null ? [{ code: { text: 'Body temperature' }, valueQuantity: { value: Number(v.temperatureC), unit: 'Cel' } }] : []),
      ...(v.pulseBpm !== null ? [{ code: { text: 'Heart rate' }, valueQuantity: { value: v.pulseBpm, unit: '/min' } }] : []),
      ...(v.spo2Percent !== null ? [{ code: { text: 'Oxygen saturation' }, valueQuantity: { value: v.spo2Percent, unit: '%' } }] : []),
    ],
  };
}

export function buildCapabilityStatement() {
  return {
    resourceType: 'CapabilityStatement',
    status: 'active',
    date: new Date().toISOString().slice(0, 10),
    kind: 'instance',
    software: {
      name: 'MediCore HIS (FHIR R4-style read-only mapping demo)',
      version: '1.0.0',
    },
    fhirVersion: '4.0.1',
    format: ['application/fhir+json'],
    rest: [
      {
        mode: 'server',
        resource: [
          { type: 'Patient', interaction: [{ code: 'read' }, { code: 'search-type' }] },
          { type: 'Practitioner', interaction: [{ code: 'search-type' }] },
          { type: 'Appointment', interaction: [{ code: 'search-type' }] },
          { type: 'Observation', interaction: [{ code: 'search-type' }] },
          { type: 'DiagnosticReport', interaction: [{ code: 'search-type' }] },
          { type: 'ServiceRequest', interaction: [{ code: 'search-type' }] },
        ],
      },
    ],
  };
}
