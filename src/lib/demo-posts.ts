/** Demonstration-only records from the approved Main/Archive/Post mockups.
 * These are not real Facebook posts and must not be exported as archive data.
 */
export interface DemoPost {
  inv: string;
  year: string;
  title: string;
  author: string;
  date: string;
  read: string;
  dept: string;
  excerpt: string;
  illustrated: boolean;
}
export const demoPosts: readonly DemoPost[] = [
  {
    inv: '0001',
    dept: 'Городских легенд',
    year: '2019',
    title: 'Записка про трамвай номер семь',
    author: 'Анна Корнеева',
    date: '14.03.2019',
    read: '4 мин чтения',
    excerpt: 'Каждое утро я сажусь в седьмой трамвай, и каждое утро он приезжает не туда, куда обещает расписание.',
    illustrated: false,
  },
  {
    inv: '0002',
    dept: 'Технического чародейства',
    year: '2020',
    title: 'Как мы чинили радиоприёмник',
    author: 'Лев Дорохов',
    date: '02.11.2020',
    read: '7 мин чтения',
    excerpt: 'У деда на антресолях нашёлся старый транзисторный приёмник. Работать он, разумеется, не хотел, но мы решили, что это не его дело, а наше.',
    illustrated: true,
  },
  {
    inv: '0003',
    dept: 'Линейного счастья',
    year: '2020',
    title: 'О пользе длинных вечеров',
    author: 'Михаил Ершов',
    date: '21.12.2020',
    read: '2 мин чтения',
    excerpt: 'Самый короткий день в году — лучший повод поговорить о длинных вечерах. Не о том, как их пережить, а о том, на что их потратить.',
    illustrated: false,
  },
] as const;
export const demoNewestFirst = [...demoPosts].reverse();
export const demoPath = (inv: string) => `/archive/${encodeURIComponent(inv)}`;
