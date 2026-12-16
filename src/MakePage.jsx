import { useState, useTransition } from "react";
import { useNavigate } from "react-router-dom";
import './styles/make_page.css'

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function MakePage() {
    const navigate = useNavigate();

    // Default new question constructor
    const newQuestion = () => ({options: ["", "", "", ""], correct: 0});

    // State for submission bar
    const [pending, startTransition] = useTransition();

    // Message shown after submitting, e.g. { type: "success", text: "Quiz saved!" }
    // (so people, including screen reader users, know whether it worked)
    const [message, setMessage] = useState(null);
    const [uploadStatus, setUploadStatus] = useState(null);

    // Quiz information
    const [name, setName] = useState("");
    const [genre, setGenre] = useState("");
    const [timer, setTimer] = useState(5);
    const [questions, setQuestions] = useState([newQuestion()]);

    // Add a new question to the quiz
    const addQuestion = () => {
        setQuestions((oldValue) => [...oldValue, newQuestion()])
    }

    // Update logic for options
    const updateOption = (questionNum, optionNum, newValue) => {
        // Pass current value
        setQuestions((oldValue) => {
            // Copy to not mutate
            const updated = structuredClone(oldValue);

            // Update value at the index
            updated[questionNum].options[optionNum] = newValue;
            return updated;
        });
    }

    // Update logic for correct answer
    const updateCorrect = (questionNum, optionNum) => {
        // Pass current value
        setQuestions((oldValue) => {
            // Copy to not mutate
            const updated = structuredClone(oldValue);

            // Update to the correct option at the index
            updated[questionNum].correct = optionNum;
            return updated;
        });
    }

    async function handleSubmit(event) {
        event.preventDefault();

        // Check whether currently saving
        if(pending){
            return;
        }
        setMessage(null);
        setUploadStatus("Uploading your quiz...")

        startTransition(async () => {
            try {
                // Attempt to save new quiz to cloud
                let response = await fetch("/.netlify/functions/quizzes", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    // the timer is the clip length, and the previews are only 30 seconds long, so 30 is the ceiling
                    body: JSON.stringify({ name, genre, timer: Math.min(Number(timer) || 5, 30), questions }),
                })

                // Reset page if successfully saved
                if(response.ok){
                    // Get new quiz information
                    let updatedQuizzes = await response.json();

                    // Get the new quiz's id
                    const ids = Object.keys(updatedQuizzes);
                    const id = ids[ids.length - 1];

                    setUploadStatus("Publishing...")
                    
                    while(true){
                        // Poll the netlify blobs api repeatedly until the quiz is found
                        response = await fetch("/.netlify/functions/quizzes", {
                            cache: "no-store"
                        })

                        // Check if the quiz has been published
                        if (response.ok){
                            // Get new quiz information
                            updatedQuizzes = await response.json();

                            // If quiz is published, continue
                            if(updatedQuizzes[id]){
                                break;
                            }
                        }

                        // 200 ms between polls
                        await wait(200);
                    }

                    // Redirect to detail page
                    navigate(`/quiz/${id}/details`);
                }
                else {
                    setMessage({ type: "error", text: "Couldn't save the quiz. Please try again." });
                }
            }
            catch {
                // e.g. no internet connection
                setMessage({ type: "error", text: "Couldn't save the quiz. Check your connection and try again." });
            }
        })
    }
    
    return (
        <section aria-labelledby="make-heading">
            <h2 id="make-heading">Make a Quiz</h2>

            <form onSubmit={handleSubmit}>
                {/* Visible <label>s (htmlFor matches the input's id) so everyone can see what each box is for,
                    even after typing (placeholders disappear) */}

                {/* Quiz Name */}
                <div className="make-field">
                    <label htmlFor="make-name">Quiz name</label>
                    <input id="make-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter a quiz name..." required />
                </div>
                
                {/* Genre */}
                <div className="make-field">
                    <label htmlFor="make-genre">Genre</label>
                    <input id="make-genre" value={genre} onChange={(e) => setGenre(e.target.value)} placeholder="Enter a genre..." required />
                </div>

                {/* Timer */}
                <div className="make-field">
                    <label htmlFor="make-timer">Timer (seconds, max 30)</label>
                    <input id="make-timer" type="number" min="1" max="30" value={timer} onChange={(e) => setTimer(e.target.value === "" ? "" : Math.min(Number(e.target.value), 30))} placeholder="Time to answer..." required />
                </div>

                {/* Questions */}
                <ol>
                    {questions.map((question, questionNum) => (
                        <li key={questionNum} className="make-questions">
                            <h3 id={`question-${questionNum}`}>Question {questionNum + 1}</h3>
                            <p className="make-hint">Pick the correct answer</p>

                            {/* Options, grouped as one radio group named by the question heading
                                (the group is a wrapper div so the <ul> stays a real list) */}
                            <div role="radiogroup" aria-labelledby={`question-${questionNum}`}>
                            <ul>
                                {question.options.map((option, optionNum) => (
                                    <li key={optionNum} className="make-options">
                                        {/* Correct option */}
                                        {/* Each label says which question and answer it is, e.g. "Question 1, answer 2 is correct",
                                            so screen reader users can tell the boxes apart */}
                                        <input aria-label={`Question ${questionNum + 1}, answer ${optionNum + 1} is correct`} type="radio" name={`correct-${questionNum}`} checked={question.correct === optionNum} onChange={() => updateCorrect(questionNum, optionNum)} />
                                        
                                        {/* Options */}
                                        <input aria-label={`Question ${questionNum + 1}, answer ${optionNum + 1}`} value={option} onChange={(e) => updateOption(questionNum, optionNum, e.target.value)} placeholder="Answer here..." required />
                                    </li>
                                ))}
                            </ul>
                            </div>
                        </li>
                    ))}
                </ol>

                {/* Status bar for quiz upload */}
                {pending && (
                    <div className="make-pending" role="status">
                        <label htmlFor="quiz-upload-bar">{uploadStatus}</label>
                        <progress id="quiz-upload-bar"></progress>
                    </div>
                )}

                <button type="button" onClick={addQuestion}>Add Question</button>
                
                <button type="submit" disabled={pending}>{pending ? "Saving..." : "Submit Quiz"}</button>

                {/* Result of submitting: role="status" / role="alert" makes screen readers read it out */}
                {message && (
                    <p className={`make-message make-${message.type}`} role={message.type === "error" ? "alert" : "status"}>
                        {message.text}
                    </p>
                )}
            </form>
        </section>
    )
}

export default MakePage