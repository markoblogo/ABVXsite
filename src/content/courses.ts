import catalogue from '../../content/online-courses.json';
export type CourseStatus = 'in_production' | 'under_review' | 'published' | 'updated';

export const courseStatuses: Record<CourseStatus, {label: string; action: string}> = {
  in_production: {label: 'In Production', action: 'Coming Soon'},
  under_review: {label: 'Under Review', action: 'Coming Soon on Udemy'},
  published: {label: 'Available', action: 'View Course on Udemy'},
  updated: {label: 'Recently Updated', action: 'View Course on Udemy'},
};

export type Course = {
  id: string; slug: string; title: string; shortTitle?: string; subtitle: string; shortSubtitle?: string; summary: string;
  status: CourseStatus; language: string; lectures: number; level: string;
  platform: string; courseUrl?: string; image: {src: string; alt: string; width: number; height: number};
  description: string[]; outcomes: string[]; tags: string[];
};

export const instructorProfile = catalogue.instructorProfile;
export const courses = catalogue.courses as Course[];
