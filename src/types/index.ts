export type Role = 'membre' | 'president' | 'adjoint' | 'tresorier' | 'secretaire'
export type Statut = 'en_attente' | 'valide' | 'refuse'

export type Membre = {
  id: string
  email: string
  nom: string
  prenom: string
  telephone: string
  photo_path?: string | null
  statut: Statut
  role: Role
  numero_membre?: string | null
  date_inscription?: string | null
  date_validation?: string | null
}

export type Tuteur = { membre_id: string; nom_tuteur: string; telephone_tuteur: string }
