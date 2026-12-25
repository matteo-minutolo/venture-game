import { founding } from '../../../i18n/founding';
import { Link } from '../Link';

/** The way in to the four steps, from the screens about what the player has and does. */
export const FoundLink = () => <Link to="found" className="control found-link">{founding.title}</Link>;
