export function validateComplaintForm({ subject = '', description = '' }) {
  const cleanSubject = subject.trim()
  const cleanDescription = description.trim()

  if (cleanSubject.length < 5 || cleanSubject.length > 120) {
    return 'Subject must be between 5 and 120 characters.'
  }
  if (cleanDescription.length < 20 || cleanDescription.length > 3000) {
    return 'Description must be between 20 and 3000 characters.'
  }
  return ''
}
