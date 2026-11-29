import MediaPanel from '@/components/MediaPanel';
import TagList from '@/components/TagList';
import JsonLd from '@/components/JsonLd';
import {courses, courseStatuses, instructorProfile} from '@/content/courses';
import styles from './OnlineCourses.module.css';

export default function OnlineCourses() {
  return <section id="courses" className={styles.section} aria-labelledby="courses-title">
    <div className={styles.intro}>
      <div>
        <div className="eyebrow">01 / Education</div>
        <h2 id="courses-title">Online Courses</h2>
        <h3>Learn by Building.</h3>
        <p>Practical education for a world shaped by artificial intelligence, emerging technologies, and creative innovation.</p>
        <p>My courses combine clear explanations, hands-on demonstrations, real-world examples, and structured exercises designed to turn knowledge into practical skills.</p>
        <p>The focus is on applied AI, software development, automation, product design, creative technology, and independent digital production.</p>
        <p>Rather than simply explaining what tools can do, these courses explore how to use them effectively, understand their limitations, and create meaningful results.</p>
        <p>Designed for curious minds, independent creators, developers, entrepreneurs, and professionals who want to learn by doing.</p>
        <p>Educational content developed with Framewright, my independent AI-assisted creative production studio.</p>
        <strong>Build. Test. Create.</strong>
      </div>
      <MediaPanel image={{src:'/media/courses/online-courses.webp', alt:'ABVx Online Courses workspace — practical learning, AI, tools and creative production', width:1617,height:973}} title="ABVx Online Courses" />
    </div>
    {courses.map(course => {
      const status = courseStatuses[course.status];
      const available = ['published', 'updated'].includes(course.status) && Boolean(course.courseUrl);
      return <article key={course.id} id={course.slug} className={styles.card} aria-labelledby={`${course.slug}-title`}>
        <JsonLd id={`jsonld-${course.slug}`} data={{'@context':'https://schema.org','@type':'Course', '@id':`https://abvx.xyz/books#${course.slug}`,name:course.title,description:course.summary,inLanguage:'en',educationalLevel:course.level,provider:{'@type':'Organization',name:'ABVx',url:'https://abvx.xyz'},image:`https://abvx.xyz${course.image.src}`,url:`https://abvx.xyz/books#${course.slug}`}} />
        <div className={styles.cardTop}>
          <MediaPanel image={course.image} title={course.title} />
          <div>
            <div className="eyebrow">ABVx / Online Courses / 001</div>
            <h3 id={`${course.slug}-title`}>{course.title}</h3>
            <p className={styles.subtitle}>{course.subtitle}</p>
            <span className={styles.status}>{status.label}</span>
            <p>{course.summary}</p>
            <ul className={styles.facts} aria-label="Course details"><li>{course.language}</li><li>{course.lectures} lectures</li><li>{course.level}</li><li>{course.platform}</li></ul>
            <p>Produced with Framewright</p>
            <TagList tags={course.tags} />
            {available ? <a className={styles.action} href={course.courseUrl} target="_blank" rel="noopener noreferrer">{status.action} ↗</a> : <p className={styles.comingSoon}>{status.action}</p>}
          </div>
        </div>
        <details className={styles.details}>
          <summary>About this course &amp; what you will learn</summary>
          <div>{course.description.map(text=><p key={text}>{text}</p>)}<h4>What You Will Learn</h4><ul>{course.outcomes.map(text=><li key={text}>{text}</li>)}</ul></div>
        </details>
      </article>;
    })}
    <div className={styles.profile}><h3>Explore my instructor profile on Udemy</h3><p>Discover my courses and educational projects.</p><a className={styles.action} href={instructorProfile} target="_blank" rel="noopener noreferrer">View profile ↗</a></div>
  </section>;
}
