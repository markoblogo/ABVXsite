import ActionLinks from '@/components/ActionLinks';
import seriesLayout from '@/app/books/series-layout.module.css';
import MediaPanel from '@/components/MediaPanel';
import TagList from '@/components/TagList';
import JsonLd from '@/components/JsonLd';
import {courses, courseStatuses, instructorProfile} from '@/content/courses';
import styles from './OnlineCourses.module.css';

export default function OnlineCourses() {
  return <section id="courses" className={`home-section ${styles.section}`} aria-labelledby="education-title">
    <div className="home-section__header">
      <div className="eyebrow">Learning</div>
      <h2 id="education-title">Education.</h2>
    </div>
    <article className="books-series-line" aria-labelledby="courses-title">
      <div className="books-series-line__top books-series-line__top--with-media">
        <div className="books-series-line__header">
          <div className="eyebrow">Online learning</div>
          <h3 id="courses-title">Courses</h3>
          <p>Learn by Building. Practical courses in applied AI, software development, automation and creative technology, produced with Framewright.</p>
          <div className="books-series-line__meta"><span>{courses.length} {courses.length === 1 ? 'course' : 'courses'}</span></div>
          <div className={`books-series-line__actions ${seriesLayout.catalogueActions} ${seriesLayout.actionScope}`}>
            <TagList tags={['Applied AI', 'Software Development', 'Creative Technology']} />
            <ActionLinks kind="work" links={[{type:"other",label:"Udemy profile",url:instructorProfile}]} compact />
          </div>
        </div>
        <div className={`books-series-line__media ${styles.cover}`}>
          <MediaPanel image={{src:'/media/courses/online-courses.webp',alt:'ABVx Online Courses workspace — practical learning, AI, tools and creative production',width:1617,height:973}} title="ABVx Online Courses" />
        </div>
      </div>
      <div className="books-mixed-grid">
    {courses.map(course => {
      const status = courseStatuses[course.status];
      const available = ['published', 'updated'].includes(course.status) && Boolean(course.courseUrl);
      return <article key={course.id} id={course.slug} className={`book-catalogue-card book-catalogue-card--landscape ${styles.card}`} aria-labelledby={`${course.slug}-title`}>
        <JsonLd id={`jsonld-${course.slug}`} data={{'@context':'https://schema.org','@type':'Course', '@id':`https://abvx.xyz/books#${course.slug}`,name:course.title,description:course.summary,inLanguage:'en',educationalLevel:course.level,provider:{'@type':'Organization',name:'ABVx',url:'https://abvx.xyz'},image:`https://abvx.xyz${course.image.src}`,url:`https://abvx.xyz/books#${course.slug}`}} />
        <div className="book-catalogue-card__cover-link"><MediaPanel image={course.image} title={course.title} /></div>
        <div className="catalogue-card__body">
          <div className="catalogue-type-label">Online course</div>
          <div className="catalogue-card__meta">{status.label} · {course.language} · {course.lectures} lectures · {course.platform}</div>
          <h4 className="catalogue-card__title" id={`${course.slug}-title`}>{course.shortTitle || course.title}</h4>
          <p className="book-catalogue-card__subtitle">{course.shortSubtitle || course.subtitle}</p>
          <p>{course.summary}</p>
          <details className={styles.details}>
            <summary className="editorial-section-link">Course overview <span aria-hidden="true">→</span></summary>
            <div>
              <h5>{course.title}</h5>
              <p>{course.subtitle}</p>
              <p>{course.summary}</p>
              <ul className={styles.facts} aria-label="Course details"><li>{course.language}</li><li>{course.lectures} lectures</li><li>{course.level}</li><li>{course.platform}</li></ul>
              <p>Produced with Framewright</p>
              <TagList tags={course.tags} />
              {!available ? <p className={styles.comingSoon}>{status.action}</p> : null}
              {course.description.map(text=><p key={text}>{text}</p>)}
              <h5>What You Will Learn</h5>
              <ul aria-label="Learning outcomes">{course.outcomes.map(text=><li key={text}>{text}</li>)}</ul>
            </div>
          </details>
          <TagList tags={course.tags.slice(0,4)} />
          {available && course.courseUrl ? <ActionLinks kind="work" links={[{type:'other',label:status.action,url:course.courseUrl}]} compact /> : null}
        </div>
      </article>;
    })}
      </div>
    </article>
  </section>;
}
