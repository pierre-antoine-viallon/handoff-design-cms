<?php

/**
 * Aperçu statique d'un thème Drupal du modèle handoff-design-cms.
 *
 * Rend chaque gabarit de templates/maquettes avec Twig 3, le moteur de
 * Drupal 11, et les mêmes fonctions de données que <thème>.theme
 * (_<thème>_urls, _<thème>_navigation, _<thème>_footer, si elles existent).
 * Chaque gabarit peut poser en tête {% set site_profil = '...' %} et
 * {% set site_titre = '...' %}.
 * Les fonctions propres à Drupal (|t, attach_library, composants SDC,
 * attributs) sont reproduites au plus près de leur comportement réel.
 *
 * Usage : php tools/drupal/apercu.php <thème> <sortie> [maquette ...]
 */

declare(strict_types=1);

require __DIR__ . '/vendor/deprecation-function.php';
spl_autoload_register(static function (string $classe): void {
  if (str_starts_with($classe, 'Twig\\')) {
    $fichier = __DIR__ . '/vendor/twig/src/' . str_replace('\\', '/', substr($classe, 5)) . '.php';
    if (is_file($fichier)) {
      require $fichier;
    }
  }
});
foreach (['core', 'debug', 'escaper', 'string_loader'] as $f) {
  require __DIR__ . '/vendor/twig/src/Resources/' . $f . '.php';
}

use Twig\Environment;
use Twig\Loader\ChainLoader;
use Twig\Loader\FilesystemLoader;
use Twig\Loader\LoaderInterface;
use Twig\Markup;
use Twig\Source;
use Twig\TwigFilter;
use Twig\TwigFunction;

[$script, $theme, $sortie] = $argv + [NULL, NULL, NULL];
if (!$theme || !$sortie) {
  fwrite(STDERR, "Usage : php apercu.php <thème> <sortie> [maquette ...]\n");
  exit(1);
}
$theme = realpath($theme);
$nomTheme = basename($theme);
@mkdir($sortie, 0777, TRUE);
$sortie = realpath($sortie);
// Chemin du thème vu depuis les pages de l'aperçu.
$relTheme = '../' . $nomTheme;

require $theme . '/' . $nomTheme . '.theme';

/**
 * Équivalent de Drupal\Core\Template\Attribute, réduit à l'usage des gabarits.
 */
final class DrupalAttribute implements \IteratorAggregate {

  private array $valeurs = [];

  public function __construct(array $valeurs = []) {
    foreach ($valeurs as $nom => $valeur) {
      $this->setAttribute($nom, $valeur);
    }
  }

  public function addClass(...$classes): self {
    foreach ($classes as $c) {
      foreach ((array) $c as $x) {
        if ($x !== NULL && $x !== '' && $x !== FALSE) {
          $this->valeurs['class'][] = (string) $x;
        }
      }
    }
    if (isset($this->valeurs['class'])) {
      $this->valeurs['class'] = array_values(array_unique($this->valeurs['class']));
    }
    return $this;
  }

  public function removeClass(...$classes): self {
    $retirer = array_merge(...array_map(static fn($c) => (array) $c, $classes));
    $this->valeurs['class'] = array_values(array_diff($this->valeurs['class'] ?? [], $retirer));
    return $this;
  }

  public function hasClass(string $classe): bool {
    return in_array($classe, $this->valeurs['class'] ?? [], TRUE);
  }

  public function setAttribute(string $nom, $valeur): self {
    if ($nom === 'class') {
      $this->valeurs['class'] = [];
      return $this->addClass($valeur);
    }
    $this->valeurs[$nom] = $valeur;
    return $this;
  }

  public function removeAttribute(...$noms): self {
    foreach ($noms as $n) {
      unset($this->valeurs[$n]);
    }
    return $this;
  }

  public function hasAttribute(string $nom): bool {
    return isset($this->valeurs[$nom]);
  }

  public function getIterator(): \ArrayIterator {
    return new \ArrayIterator($this->valeurs);
  }

  public function __toString(): string {
    $html = '';
    foreach ($this->valeurs as $nom => $valeur) {
      if ($valeur === NULL || $valeur === FALSE || ($nom === 'class' && !$valeur)) {
        continue;
      }
      if ($valeur === TRUE) {
        $html .= ' ' . $nom;
        continue;
      }
      $v = is_array($valeur) ? implode(' ', $valeur) : (string) $valeur;
      $html .= ' ' . $nom . '="' . htmlspecialchars($v, ENT_QUOTES) . '"';
    }
    return $html;
  }

}

/**
 * Chargeur des composants SDC : « <thème>:badge » désigne
 * components/badge/badge.twig. Comme dans Drupal, chaque composant reçoit
 * une variable « attributes » et sa feuille de style est jointe à la page.
 */
final class ComposantsLoader implements LoaderInterface {

  public array $utilises = [];

  public function __construct(private string $theme, private string $nom) {}

  private function fichier(string $nom): ?string {
    if (!preg_match('/^' . preg_quote($this->nom, '/') . ':([a-z0-9-]+)$/', $nom, $m)) {
      return NULL;
    }
    $f = $this->theme . '/components/' . $m[1] . '/' . $m[1] . '.twig';
    return is_file($f) ? $f : NULL;
  }

  public function getSourceContext(string $name): Source {
    $f = $this->fichier($name);
    if (!$f) {
      throw new \Twig\Error\LoaderError('Composant inconnu : ' . $name);
    }
    $this->utilises[basename(dirname($f))] = TRUE;
    $code = '{% set attributes = attributes is defined and attributes is not null ? attributes : create_attribute() %}' . file_get_contents($f);
    return new Source($code, $name, $f);
  }

  public function getCacheKey(string $name): string {
    // Appelée à chaque chargement, même quand le gabarit est déjà compilé.
    if ($f = $this->fichier($name)) {
      $this->utilises[basename(dirname($f))] = TRUE;
    }
    return $name;
  }

  public function isFresh(string $name, int $time): bool {
    return FALSE;
  }

  public function exists(string $name): bool {
    return $this->fichier($name) !== NULL;
  }

}

/**
 * Lecture du fichier .libraries.yml (sous-ensemble YAML utilisé par Drupal).
 */
function lire_bibliotheques(string $fichier): array {
  $libs = [];
  $lib = $section = $groupe = NULL;
  foreach (file($fichier) as $ligne) {
    if (preg_match('/^\s*(#.*)?$/', $ligne)) {
      continue;
    }
    preg_match('/^( *)(.*)$/', rtrim($ligne), $m);
    $retrait = strlen($m[1]);
    $texte = $m[2];
    if ($retrait === 0) {
      $lib = rtrim($texte, ':');
      $libs[$lib] = ['css' => [], 'js' => [], 'dependencies' => []];
      $section = NULL;
    }
    elseif ($retrait === 2) {
      $section = rtrim(explode(':', $texte)[0]);
      $groupe = NULL;
    }
    elseif ($section === 'dependencies' && str_starts_with($texte, '- ')) {
      $libs[$lib]['dependencies'][] = trim(substr($texte, 2));
    }
    elseif ($section === 'css' && $retrait === 4) {
      $groupe = rtrim($texte, ':');
    }
    elseif ($section === 'css' && $retrait === 6 && preg_match('/^([^\s:]+(?::\/\/[^\s:]+)?):/', $texte, $f)) {
      $libs[$lib]['css'][] = $f[1];
    }
    elseif ($section === 'js' && $retrait === 4 && preg_match('/^([^\s:]+):/', $texte, $f)) {
      $libs[$lib]['js'][] = $f[1];
    }
  }
  return $libs;
}

// Adresses de l'aperçu : une clé de _<thème>_urls() pointe vers le fichier
// de l'écran du même nom (soulignés changés en tirets) quand il existe,
// sinon vers « # ».
$maquettes = array_map(static fn($f) => basename($f, '.html.twig'), glob($theme . '/templates/maquettes/*.html.twig'));
$appeler = static function (string $fonction, array $args = [], $defaut = []) use ($nomTheme) {
  $f = '_' . $nomTheme . '_' . $fonction;
  return function_exists($f) ? $f(...$args) : $defaut;
};
$urls = [];
foreach ($appeler('urls') as $cle => $url) {
  $cible = str_replace('_', '-', $cle);
  $urls[$cle] = in_array($cible, $maquettes, TRUE) ? $cible . '.html' : '#';
}
if (in_array('accueil', $maquettes, TRUE)) {
  $urls['accueil'] = 'accueil.html';
}
$nomSite = getenv('HANDOFF_SITE') ?: $nomTheme;

$demandees = array_slice($argv, 3) ?: $maquettes;
$libs = lire_bibliotheques($theme . '/' . $nomTheme . '.libraries.yml');

foreach ($demandees as $maquette) {
  $composants = new ComposantsLoader($theme, $nomTheme);
  $fs = new FilesystemLoader([], $theme);
  $fs->addPath($theme . '/templates', $nomTheme);
  $twig = new Environment(new ChainLoader([$composants, $fs]), ['strict_variables' => FALSE, 'autoescape' => 'html']);

  // Comme Drupal\Core\Template\Attribute (MarkupInterface), les attributs ne sont pas échappés.
  $twig->getRuntime(\Twig\Runtime\EscaperRuntime::class)->addSafeClass(DrupalAttribute::class, ['html']);
  $jointes = [];
  $twig->addFunction(new TwigFunction('attach_library', static function (string $lib) use (&$jointes) {
    $jointes[] = $lib;
    return '';
  }));
  $twig->addFunction(new TwigFunction('create_attribute', static fn(array $v = []) => new DrupalAttribute($v)));
  $twig->addFunction(new TwigFunction('file_url', static fn(string $p) => $p));
  // Comme TranslatableMarkup : la chaîne source est sûre, seules les valeurs
  // de remplacement sont échappées (@ texte, % texte en <em>).
  $twig->addFilter(new TwigFilter('t', static function ($texte, array $args = []) {
    $texte = (string) $texte;
    foreach ($args as $cle => $valeur) {
      $v = $valeur instanceof Markup ? (string) $valeur : htmlspecialchars((string) $valeur, ENT_QUOTES);
      if ($cle[0] === '%') {
        $v = '<em class="placeholder">' . $v . '</em>';
      }
      $texte = str_replace($cle, $v, $texte);
    }
    return new Markup($texte, 'UTF-8');
  }, ['is_safe' => ['html']]));
  $twig->addFilter(new TwigFilter('clean_class', static fn($s) => strtolower(preg_replace('/[^A-Za-z0-9_-]+/', '-', (string) $s))));
  $twig->addFilter(new TwigFilter('clean_id', static fn($s) => strtolower(preg_replace('/[^A-Za-z0-9_-]+/', '-', (string) $s))));
  $twig->addFilter(new TwigFilter('render', static fn($s) => $s, ['is_safe' => ['html']]));
  $twig->addFilter(new TwigFilter('without', static function ($el, ...$cles) {
    if ($el instanceof DrupalAttribute) {
      $c = clone $el;
      return $c->removeAttribute(...$cles);
    }
    return array_diff_key((array) $el, array_flip($cles));
  }));

  $source = file_get_contents($theme . '/templates/maquettes/' . $maquette . '.html.twig');
  preg_match("/{%\s*set site_profil = '([a-z_-]+)'/", $source, $p);
  $profil = $p[1] ?? 'public';
  // Titre entre apostrophes ou entre guillemets droits.
  preg_match("/{%\s*set site_titre\s*=\s*(?:'((?:[^'\\\\]|\\\\.)*)'|\"((?:[^\"\\\\]|\\\\.)*)\")/", $source, $t);
  $titre = stripcslashes(($t[1] ?? '') !== '' ? $t[1] : (($t[2] ?? '') !== '' ? $t[2] : $maquette));

  $twig->addGlobal('directory', $relTheme);
  $twig->addGlobal('base_path', '');
  $twig->addGlobal('site_urls', $urls);
  $twig->addGlobal('site_nav', $appeler('navigation', [$profil, $urls]));
  $twig->addGlobal('site_nav_active', '');
  $twig->addGlobal('site_footer', $appeler('footer'));
  $twig->addGlobal('site_name', $nomSite);
  $twig->addGlobal('page', []);

  $corps = $twig->render('@' . $nomTheme . '/maquettes/' . $maquette . '.html.twig', ['site_profil' => $profil]);

  // Bibliothèques : socle, profil, jointes par les gabarits, composants.
  $css = $js = [];
  $vues = [];
  $ajouter = static function (string $nom) use (&$ajouter, &$vues, &$css, &$js, $libs, $relTheme, $nomTheme): void {
    if (isset($vues[$nom])) {
      return;
    }
    $vues[$nom] = TRUE;
    [$ext, $lib] = explode('/', $nom) + [NULL, NULL];
    if ($ext === 'core') {
      $js['drupal-shim.js'] = TRUE;
      return;
    }
    if ($ext !== $nomTheme || !isset($libs[$lib])) {
      return;
    }
    foreach ($libs[$lib]['dependencies'] as $d) {
      $ajouter($d);
    }
    foreach ($libs[$lib]['css'] as $f) {
      $css[str_contains($f, '://') ? $f : $relTheme . '/' . $f] = TRUE;
    }
    foreach ($libs[$lib]['js'] as $f) {
      $js[$relTheme . '/' . $f] = TRUE;
    }
  };
  $ajouter($nomTheme . '/global');
  $ajouter($nomTheme . '/page-' . $profil);
  foreach ($jointes as $l) {
    $ajouter($l);
  }
  foreach (array_keys($composants->utilises) as $c) {
    $base = $theme . '/components/' . $c . '/' . $c;
    if (is_file($base . '.css')) {
      $css[$relTheme . '/components/' . $c . '/' . $c . '.css'] = TRUE;
    }
    if (is_file($base . '.js')) {
      $js['drupal-shim.js'] = TRUE;
      $js[$relTheme . '/components/' . $c . '/' . $c . '.js'] = TRUE;
    }
  }
  // Le correctif Drupal passe en premier.
  if (isset($js['drupal-shim.js'])) {
    $js = ['drupal-shim.js' => TRUE] + $js;
  }

  $head = '';
  foreach (array_keys($css) as $f) {
    $head .= '<link rel="stylesheet" href="' . htmlspecialchars($f) . '">' . "\n";
  }
  foreach (array_keys($js) as $f) {
    $head .= '<script src="' . htmlspecialchars($f) . '" defer></script>' . "\n";
  }
  $html = "<!doctype html>\n<html lang=\"fr\">\n<head>\n<meta charset=\"utf-8\">\n"
    . "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n"
    . '<title>' . htmlspecialchars($titre) . " | " . htmlspecialchars($nomSite) . "</title>\n" . $head
    . "</head>\n<body class=\"profil--" . $profil . "\">\n" . trim($corps) . "\n</body>\n</html>\n";
  file_put_contents($sortie . '/' . $maquette . '.html', $html);
  echo $maquette . "\n";
}
