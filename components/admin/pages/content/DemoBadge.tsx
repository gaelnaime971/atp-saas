import c from './content.module.css'

/** Badge des blocs encore en démo (jusqu'à la connexion d'Instagram). */
export default function DemoBadge() {
  return (
    <span className={c.demo} title="Données de démo : fictives jusqu’à la connexion d’Instagram (prochaine étape).">
      Démo<span className={c.srOnly}> : données fictives jusqu’à la connexion d’Instagram</span>
    </span>
  )
}
