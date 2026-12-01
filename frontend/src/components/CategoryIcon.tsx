import {
  Award,
  BookOpen,
  Briefcase,
  Compass,
  GraduationCap,
  Laptop,
  Sparkles,
  Users,
} from 'lucide-react';

interface CategoryIconProps {
  icon?: string | null;
  className?: string;
}

export function CategoryIcon({ icon, className = 'h-5 w-5' }: CategoryIconProps) {
  switch ((icon ?? '').toLowerCase()) {
    case 'briefcase':
      return <Briefcase className={className} aria-hidden="true" />;
    case 'graduation-cap':
      return <GraduationCap className={className} aria-hidden="true" />;
    case 'laptop':
      return <Laptop className={className} aria-hidden="true" />;
    case 'award':
      return <Award className={className} aria-hidden="true" />;
    case 'book-open':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'users':
      return <Users className={className} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    default:
      return <Compass className={className} aria-hidden="true" />;
  }
}
