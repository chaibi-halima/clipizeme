import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo.tsx";

export const metadata: Metadata = { title: "Règles de confidentialité · ClipizeMe", description: "Quelles données ClipizeMe enregistre, pourquoi, et comment les récupérer ou les effacer." };

// À compléter avant la publication (voir store/fiche-play-store.md).
const EDITOR = "[nom de l’éditeur]", CONTACT = "[e-mail de contact]", HOST = "[hébergeur, pays]";
const UPDATED = "23 décembre 2026";

export default function Page() {
  return (
    <>
      <header className="top"><div className="wrap"><Link href="/" aria-label="Accueil" style={{ color: "inherit", textDecoration: "none" }}><Logo /></Link><h1>Règles de confidentialité</h1></div></header>
      <main className="wrap"><article className="stack legal">
        <p className="muted">Dernière mise à jour : {UPDATED}</p>
        <p>ClipizeMe t’aide à suivre tes collabs, tes droits d’usage, ton argent et tes contenus. Pour ça, l’app enregistre ce que tu y saisis. Cette page explique quelles données, pourquoi, où elles sont, et comment les récupérer ou les effacer.</p>

        <h2>Qui est responsable de tes données</h2>
        <p>{EDITOR}, qui édite ClipizeMe. Pour toute question sur tes données : <b>{CONTACT}</b>.</p>

        <h2>Ce que ClipizeMe enregistre</h2>
        <ul>
          <li><b>Ton compte</b> : le nom que tu choisis et ton mot de passe. Le mot de passe n’est jamais enregistré tel quel : seule une empreinte chiffrée (scrypt) est gardée, qui ne permet pas de le retrouver.</li>
          <li><b>Ce que tu saisis</b> : tes collabs (marques, montants, livrables, cadeaux, conditions d’usage), tes droits d’usage et les vidéos surveillées, tes contenus et leur planning, tes idées, tes relevés d’abonnés et objectifs, tes tarifs, tes conditions, et le message d’une marque si tu le colles dans l’app.</li>
          <li><b>Tes photos et vidéos</b> : celles que tu ajoutes à un contenu, en les choisissant dans ta galerie ou en les filmant.</li>
          <li><b>Ta session</b> : un jeton de connexion, valable 30 jours, pour ne pas te redemander ton mot de passe. Le serveur n’en garde qu’une empreinte.</li>
        </ul>
        <p>ClipizeMe ne demande ni ton adresse e-mail, ni ton téléphone, ni ta position, ni tes contacts. Il n’y a ni publicité, ni mesure d’audience, ni traceur. Tes données ne sont ni vendues, ni louées, ni utilisées pour autre chose que faire marcher l’app.</p>

        <h2>Pourquoi</h2>
        <p>Uniquement pour te rendre le service : afficher, calculer et garder ce que tu as saisi, d’un appareil à l’autre. C’est la base légale de ce traitement : l’exécution du service que tu utilises (article 6.1.b du RGPD).</p>

        <h2>Où sont tes données</h2>
        <ul>
          <li><b>Sur le serveur de ClipizeMe</b>, chez {HOST}. Les échanges entre l’app et le serveur sont chiffrés (HTTPS).</li>
          <li><b>Sur ton téléphone</b>, l’app garde seulement ton jeton de connexion, ton réglage des rappels et, le temps de l’envoyer, une vidéo que tu viens de filmer (elle est effacée du téléphone une fois envoyée).</li>
          <li><b>Les rappels</b> sont programmés sur ton téléphone, par ton téléphone : ils ne passent par aucun serveur.</li>
        </ul>

        <h2>Avec qui elles sont partagées</h2>
        <ul>
          <li><b>Personne d’autre que toi</b> n’a accès à ton compte. L’hébergeur du serveur stocke les données pour le compte de ClipizeMe, sans les exploiter.</li>
          <li><b>Polices de caractères</b> : l’app charge ses polices depuis Google Fonts. Ton appareil contacte alors les serveurs de Google, qui voient son adresse IP, comme pour tout site qui utilise ces polices.</li>
          <li><b>Quand tu partages</b> une vidéo ou ton export vers une autre app (TikTok, Instagram, messagerie…), c’est toi qui choisis, et ce que tu envoies suit alors les règles de cette app.</li>
        </ul>

        <h2>Combien de temps</h2>
        <p>Tant que ton compte existe. Les sessions expirent au bout de 30 jours. Une vidéo retirée d’un contenu est effacée du serveur. Quand tu supprimes ton compte, tout ce qu’il contient est effacé tout de suite et définitivement : collabs, droits, contenus, idées, photos, vidéos et sessions.</p>

        <h2>Tes droits</h2>
        <p>Tu peux à tout moment :</p>
        <ul>
          <li><b>récupérer toutes tes données</b> : Mon compte › Exporter mes données (un fichier que tu peux réimporter, droits d’accès et de portabilité) ;</li>
          <li><b>les corriger</b> directement dans l’app ;</li>
          <li><b>les effacer</b>, en tout ou en partie, directement dans l’app ;</li>
          <li>t’opposer à un traitement ou en demander la limitation, en écrivant à {CONTACT}.</li>
        </ul>
        <p>Si tu estimes que tes droits ne sont pas respectés, tu peux saisir la CNIL (cnil.fr).</p>

        <h2 id="supprimer">Supprimer ton compte</h2>
        <p>Dans l’app ou sur le site : <b>Mon compte › Supprimer mon compte</b>, puis confirme avec ton mot de passe. Ton compte et toutes ses données sont effacés aussitôt, sans retour possible : pense à exporter tes données avant si tu veux les garder.</p>
        <p>Si tu n’as plus accès à ton compte (mot de passe oublié, app désinstallée), écris à <b>{CONTACT}</b> en indiquant le nom de ton compte : il est supprimé sous 30 jours au plus.</p>

        <h2>Sécurité</h2>
        <p>Mots de passe et jetons gardés sous forme d’empreinte, échanges chiffrés, liens vers les vidéos signés et valables quelques heures seulement, et chaque compte ne voit que ses propres données.</p>

        <h2>Âge</h2>
        <p>ClipizeMe s’adresse aux personnes de 15 ans et plus.</p>

        <h2>Changements</h2>
        <p>Si ces règles changent, la nouvelle version est publiée sur cette page, avec sa date.</p>

        <p><Link href="/">Retour à ClipizeMe</Link></p>
      </article></main>
    </>
  );
}
